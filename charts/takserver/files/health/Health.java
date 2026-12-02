// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Answers each uptime path from the result files health.sh writes.
// 200 when the last check passed and is newer than STALE_SECONDS, else 503.
// Uses the JDK's built-in HTTP server, so no extra image or dependency.

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.io.InputStream;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.Set;

public class Health {
  static String certificateMetrics(Path dir) {
    StringBuilder metrics = new StringBuilder();
    metrics.append("# HELP tak_certificate_not_after_seconds TAK certificate expiry as Unix time.\n");
    metrics.append("# TYPE tak_certificate_not_after_seconds gauge\n");
    metrics.append("# HELP tak_certificate_read_success Whether the public certificate could be read.\n");
    metrics.append("# TYPE tak_certificate_read_success gauge\n");
    // The streaming and web connectors serve certificates the chart issues
    // itself and publishes as takserver-stream.pem and takserver-web.pem.
    // Without a streaming host, TAK serves the certificate its own scripts
    // issued, takserver.pem. A release from before those files were
    // published has no takserver-web.pem, so that one is reported only
    // when it is there.
    String server = Files.exists(dir.resolve("takserver-stream.pem")) ? "takserver-stream.pem" : "takserver.pem";
    String[][] certificates = {{"ca", "ca.pem"}, {"server", server}, {"web", "takserver-web.pem"}};
    for (String[] certificate : certificates) {
      String name = certificate[0];
      Path file = dir.resolve(certificate[1]);
      if (name.equals("web") && !Files.exists(file)) {
        continue;
      }
      try (InputStream input = Files.newInputStream(file)) {
        // Each file contains the leaf followed by the CA. Read the leaf.
        X509Certificate cert = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(input);
        metrics.append("tak_certificate_not_after_seconds{certificate=\"").append(name)
          .append("\"} ").append(cert.getNotAfter().getTime() / 1000).append("\n");
        metrics.append("tak_certificate_read_success{certificate=\"").append(name).append("\"} 1\n");
      } catch (Exception e) {
        metrics.append("tak_certificate_read_success{certificate=\"").append(name).append("\"} 0\n");
      }
    }
    return metrics.toString();
  }

  public static void main(String[] args) throws Exception {
    int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8081"));
    long stale = Long.parseLong(System.getenv().getOrDefault("STALE_SECONDS", "90"));
    Path dir = Path.of(System.getenv().getOrDefault("STATE_DIR", "/tmp/health"));
    Path expiryDir = Path.of(System.getenv().getOrDefault("EXPIRY_CERT_DIR", "/expiry-certs"));
    Set<String> checks = Set.of("stream", "api", "enroll");
    HttpServer server = HttpServer.create(new InetSocketAddress(port), 32);
    server.createContext("/", exchange -> {
      String name = exchange.getRequestURI().getPath().substring(1);
      int code = 404;
      String body = "";
      if (name.equals("healthz")) {
        code = 200;
        body = "ok\n";
      } else if (name.equals("metrics")) {
        code = 200;
        body = certificateMetrics(expiryDir);
      } else if (checks.contains(name)) {
        code = 503;
        body = name + " no result yet\n";
        try {
          String[] f = Files.readString(dir.resolve(name)).trim().split(" ", 3);
          long age = System.currentTimeMillis() / 1000 - Long.parseLong(f[0]);
          body = name + " ok=" + f[1] + " age=" + age + "s " + (f.length > 2 ? f[2] : "") + "\n";
          if (f[1].equals("1") && age <= stale) {
            code = 200;
          }
        } catch (Exception e) {
          // No result file yet: 503.
        }
      }
      byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
      exchange.getResponseHeaders().set("Content-Type", name.equals("metrics")
        ? "text/plain; version=0.0.4; charset=utf-8" : "text/plain");
      exchange.sendResponseHeaders(code, bytes.length == 0 ? -1 : bytes.length);
      if (bytes.length > 0) {
        exchange.getResponseBody().write(bytes);
      }
      exchange.close();
    });
    server.start();
  }
}
