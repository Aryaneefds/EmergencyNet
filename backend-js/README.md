# EmergencyNet Backend

A peer-to-peer emergency communication backend built with Node.js and libp2p. Enables offline communication between devices on the same local network — **no internet required**.

## Features

- 🌐 **P2P Networking** — Direct device-to-device communication using libp2p
- 📡 **Auto Discovery** — Automatic peer discovery via mDNS on local networks
- 💬 **Chat Rooms** — Join topic-based chat rooms with GossipSub pub/sub
- 🔌 **REST API** — HTTP endpoints for frontend integration
- ⌨️ **CLI Interface** — Send messages directly from terminal
- 📝 **Message Logging** — All messages saved to `logs.txt`

## Installation

```bash
npm install
```

## Quick Start

### Start a node with HTTP server (for frontend)

```bash
npm start -- --port 9000 --same_string mynetwork --room emergency --nick Rescue1 --enable-http
```

### Start additional nodes on other devices

```bash
npm start -- --port 9001 --same_string mynetwork --room emergency --nick Rescue2
```

> **Important**: All devices must be connected to the same WiFi/LAN network, and `--same_string` must match for peer discovery to work.

## CLI Options

| Option | Description | Default |
|--------|-------------|---------|
| `--port <port>` | TCP port for P2P connections | `9000` |
| `--nick <name>` | Your display name in chat | `ABHI` |
| `--room <name>` | Chat room to join | `chat-room` |
| `--same_string <string>` | Network identifier for peer discovery | `disasternet` |
| `--enable-http` | Enable REST API on port 3001 | `false` |

## REST API

When `--enable-http` is enabled, the server exposes these endpoints on port 3001:

### Get Messages

```bash
GET /messages
```

Returns all messages as a JSON array.

```bash
curl http://localhost:3001/messages
# ["Hello from Rescue1", "Help needed at sector 7"]
```

### Send Message

```bash
POST /send
Content-Type: application/json

{"message": "Your message here"}
```

```bash
curl -X POST http://localhost:3001/send \
  -H "Content-Type: application/json" \
  -d '{"message": "Sending supplies to north camp"}'
```

## How It Works

```
┌─────────────────┐     mDNS Discovery     ┌─────────────────┐
│   Device A      │◄────────────────────►│   Device B      │
│   (Port 9000)   │                        │   (Port 9001)   │
│                 │     GossipSub P2P      │                 │
│   Nick: Alice   │◄────────────────────►│   Nick: Bob     │
└─────────────────┘                        └─────────────────┘
        │                                          │
        │  HTTP :3001                              │
        ▼                                          │
┌─────────────────┐                               │
│   Frontend UI   │                               │
│   (React App)   │                               │
└─────────────────┘                               │
```

1. **mDNS Discovery**: Nodes broadcast their presence on the local network
2. **Peer Connection**: Nodes with matching `--same_string` connect automatically
3. **GossipSub**: Messages are published to topic-based chat rooms
4. **HTTP Bridge**: Optional REST API allows web frontends to send/receive messages

## Use Cases

- 🚨 **Disaster Relief** — Coordinate rescue teams when cell towers are down
- 🏕️ **Remote Camps** — Communicate across a campsite with no WiFi
- 🏢 **Local Events** — Offline messaging at conferences or festivals
- 🔒 **Private Networks** — Secure, local-only communication

## Tech Stack

- **[libp2p](https://libp2p.io)** — Modular P2P networking
- **[@chainsafe/libp2p-gossipsub](https://github.com/ChainSafe/js-libp2p-gossipsub)** — Pub/sub messaging
- **[@libp2p/mdns](https://github.com/libp2p/js-libp2p/tree/main/packages/peer-discovery-mdns)** — Local peer discovery
- **[Express](https://expressjs.com)** — HTTP server
- **[Commander](https://github.com/tj/commander.js)** — CLI framework

## License

MIT
