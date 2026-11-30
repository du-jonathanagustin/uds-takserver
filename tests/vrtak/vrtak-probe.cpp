// Copyright 2026 uds-takserver authors
// SPDX-License-Identifier: GPL-3.0-only

// Connects to a TAK Server streaming input the way VR-TAK does, using
// commoncommo, the client library VR-TAK ships (VH_COT plugin).
//
// The calls and their arguments follow UVH_COTManager::Initialize and
// UVH_COTConnectionInfo::CreateConnection_Stream in TAK-Product-Center/VR:
// the same listeners, setEnableAddressReuse(false), and
// addStreamingInterface with the SA and CHAT message types, the client and
// CA PKCS#12 files read whole, both passwords, and an empty username and
// password.
//
// usage: vrtak-probe HOST PORT ssl|quic CLIENT.p12 CA.p12 CLIENTPASS CAPASS
//                    UID CALLSIGN [--send MARKER_UID] [--expect MARKER_UID]
//                    [--seconds N]
// exit 0: connected, and the expected marker (if any) arrived.
#include <commo.h>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <iterator>
#include <string>
#include <thread>
#include <vector>
#include <unistd.h>
#include <ctime>
#include <openssl/ssl.h>
#include <curl/curl.h>
#include <libxml/parser.h>

using namespace atakmap::commoncommo;

static std::atomic<bool> up(false), gotExpected(false), failed(false);
static std::string expectUid;

struct Logger : CommoLogger {
    void log(Level level, Type, const char *message, void *) override {
        if (level <= LEVEL_INFO) std::fprintf(stderr, "commo[%d]: %s\n", (int)level, message);
    }
};
struct Listener : CoTMessageListener, InterfaceStatusListener, CoTSendFailureListener, ContactPresenceListener {
    void cotMessageReceived(const char *cot, const char *) override {
        if (!expectUid.empty() && std::strstr(cot, ("uid=\"" + expectUid + "\"").c_str())) {
            std::printf("RECEIVED %s\n", expectUid.c_str());
            gotExpected = true;
        }
    }
    void interfaceUp(NetInterface *) override { std::printf("INTERFACE_UP\n"); up = true; }
    void interfaceDown(NetInterface *) override { std::printf("INTERFACE_DOWN\n"); up = false; }
    void interfaceError(NetInterface *, netinterfaceenums::NetInterfaceErrorCode code) override {
        std::printf("INTERFACE_ERROR %d\n", (int)code);
        failed = true;
    }
    void sendCoTFailure(const char *host, int port, const char *why) override {
        std::printf("SEND_FAILURE %s:%d %s\n", host, port, why);
    }
    void contactAdded(const ContactUID *) override {}
    void contactRemoved(const ContactUID *) override {}
};

static std::vector<uint8_t> slurp(const char *path) {
    std::ifstream in(path, std::ios::binary);
    return std::vector<uint8_t>((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
}

static std::string now(int offsetSeconds) {
    std::time_t t = std::time(nullptr) + offsetSeconds;
    char buf[32];
    std::strftime(buf, sizeof buf, "%Y-%m-%dT%H:%M:%SZ", std::gmtime(&t));
    return buf;
}

int main(int argc, char **argv) {
    if (argc < 10) { std::fprintf(stderr, "see the header of vrtak-probe.cpp\n"); return 2; }
    const char *host = argv[1];
    int port = std::atoi(argv[2]);
    std::string transport = argv[3];
    auto cert = slurp(argv[4]);
    auto ca = slurp(argv[5]);
    const char *certPass = argv[6], *caPass = argv[7], *uid = argv[8], *callsign = argv[9];
    std::string sendUid;
    int seconds = 45;
    for (int i = 10; i + 1 < argc; i += 2) {
        if (!std::strcmp(argv[i], "--send")) sendUid = argv[i + 1];
        else if (!std::strcmp(argv[i], "--expect")) expectUid = argv[i + 1];
        else if (!std::strcmp(argv[i], "--seconds")) seconds = std::atoi(argv[i + 1]);
    }
    if (cert.empty() || ca.empty()) { std::fprintf(stderr, "cannot read the PKCS#12 files\n"); return 2; }

    // The application owns library init, as the Unreal host process does.
    SSL_library_init();
    SSL_load_error_strings();
    OpenSSL_add_ssl_algorithms();
    curl_global_init(CURL_GLOBAL_NOTHING);
    xmlInitParser();

    ContactUID me((const uint8_t *)uid, std::strlen(uid));
    Commo commo(new Logger(), &me, callsign);
    Listener listener;
    commo.addCoTMessageListener(&listener);
    commo.addContactPresenceListener(&listener);
    commo.addInterfaceStatusListener(&listener);
    commo.addCoTSendFailureListener(&listener);
    commo.setEnableAddressReuse(false);

    CoTMessageType types[] = {SITUATIONAL_AWARENESS, CHAT};
    CommoResult result = COMMO_SUCCESS;
    auto proto = transport == "quic" ? netinterfaceenums::TRANSPORT_QUIC : netinterfaceenums::TRANSPORT_SSL;
    NetInterface *iface = commo.addStreamingInterface(proto, host, port, types, 2,
                                                       cert.data(), cert.size(), ca.data(), ca.size(),
                                                       certPass, caPass, "", "", &result);
    if (!iface) { std::printf("ADD_INTERFACE_FAILED %d\n", (int)result); return 1; }
    std::printf("ADD_INTERFACE_OK\n");

    bool sent = false;
    for (int tick = 0; tick < seconds * 4 && !failed; tick++) {
        std::this_thread::sleep_for(std::chrono::milliseconds(250));
        if (up && !sendUid.empty() && !sent) {
            std::string cot = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><event version=\"2.0\" uid=\"" + sendUid +
                "\" type=\"a-f-G-U-C\" how=\"h-g-i-g-o\" time=\"" + now(0) + "\" start=\"" + now(0) +
                "\" stale=\"" + now(600) + "\"><point lat=\"38.8895\" lon=\"-77.0353\" hae=\"10\" ce=\"10\" le=\"10\"/>"
                "<detail><contact callsign=\"" + sendUid + "\"/></detail></event>";
            CommoResult r = commo.broadcastCoT(cot.c_str(), SEND_ANY);
            std::printf("BROADCAST %s %d\n", sendUid.c_str(), (int)r);
            sent = r == COMMO_SUCCESS;
        }
        if (up && (expectUid.empty() || gotExpected) && (sendUid.empty() || (sent && tick > 12))) break;
    }
    bool ok = up && !failed && (expectUid.empty() || gotExpected) && (sendUid.empty() || sent);
    std::printf(ok ? "PROBE_OK\n" : "PROBE_FAILED\n");
    std::fflush(stdout);
    _exit(ok ? 0 : 1);
}
