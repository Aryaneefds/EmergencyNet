/**
 * DisasterNet - JavaScript Backend
 * 
 * An offline-first, peer-to-peer emergency communication system.
 * This is the JavaScript/Node.js port of the original Go implementation.
 * 
 * Equivalent to: cmd/disasternet/main.go
 */

import { createLibp2p } from 'libp2p'
import { tcp } from '@libp2p/tcp'
import { noise } from '@chainsafe/libp2p-noise'
import { yamux } from '@chainsafe/libp2p-yamux'
import { identify } from '@libp2p/identify'
import { gossipsub } from '@chainsafe/libp2p-gossipsub'
import { mdns } from '@libp2p/mdns'
import express from 'express'
import cors from 'cors'
import { Command } from 'commander'
import * as readline from 'readline'
import * as fs from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { joinChatRoom } from './p2p/pubsub.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Message storage (equivalent to Go's MessageArr and messageMu)
let messageArr = []
let chatRoom = null

/**
 * Store a message in the message array.
 * Equivalent to Go's StoreMessage function.
 */
function storeMessage(msg) {
    messageArr.push(msg)
}

// CLI argument parsing (equivalent to Go's flag package)
const program = new Command()
program
    .name('disasternet')
    .description('DisasterNet P2P emergency communication backend')
    .option('--port <port>', 'port to listen on', '9000')
    .option('--nick <nickname>', 'nickname to use in chat', 'ABHI')
    .option('--room <room>', 'name of chat room to join', 'chat-room')
    .option('--same_string <string>', 'mDNS service tag for peer discovery', 'disasternet')
    .option('--enable-http', 'run HTTP server for frontend on port 3001', false)
    .parse()

const options = program.opts()

async function main() {
    console.log('Starting DisasterNet...')
    console.log('Options:', options)

    // Create libp2p node with all services
    // Equivalent to: h, _, err1 := p2p.CreateHost(*port)
    //                ps, err := pubsub.NewGossipSub(ctx, h)
    //                peerChan := p2p.InitMDNS(h, *sameNetworkString)
    const node = await createLibp2p({
        addresses: {
            listen: [`/ip4/0.0.0.0/tcp/${options.port}`]
        },
        transports: [tcp()],
        connectionEncrypters: [noise()],
        streamMuxers: [yamux()],
        services: {
            identify: identify(),
            pubsub: gossipsub({
                allowPublishToZeroTopicPeers: true,
                emitSelf: false // Don't receive our own messages
            })
        },
        peerDiscovery: [
            mdns({
                serviceTag: options.same_string,
                interval: 1000
            })
        ]
    })

    await node.start()

    const peerId = node.peerId.toString()
    const connectionString = `/ip4/127.0.0.1/tcp/${options.port}/p2p/${peerId}`

    console.log('Hello, my Peer ID is:', peerId)
    console.log('Listening on:', `/ip4/0.0.0.0/tcp/${options.port}`)
    console.log('My host Address:', node.getMultiaddrs().map(a => a.toString()))
    console.log('Connection string:', connectionString)

    // Handle peer discovery via mDNS
    // Equivalent to Go's goroutine that reads from peerChan
    node.addEventListener('peer:discovery', async (evt) => {
        const peer = evt.detail
        const discoveredPeerId = peer.id.toString()

        // If other end peer id greater than us, don't connect to it
        // Equivalent to Go's: if peer.ID > h.ID() { continue }
        if (discoveredPeerId > peerId) {
            console.log(`Found peer: ${discoveredPeerId} - id is greater than us, wait for it to connect to us`)
            return
        }

        console.log('Discovered new peer via mDNS:', discoveredPeerId)

        try {
            await node.dial(peer.id)
            console.log('Connection to the peer found through MDNS has been established')
            console.log('Peer Id:', discoveredPeerId)
        } catch (err) {
            console.log('Connection failed:', err.message)
        }
    })

    // Handle peer connection events
    node.addEventListener('peer:connect', (evt) => {
        console.log('Peer connected:', evt.detail.toString())
    })

    node.addEventListener('peer:disconnect', (evt) => {
        console.log('Peer disconnected:', evt.detail.toString())
    })

    // Use nickname from CLI or default
    // Equivalent to Go's: nick := *nickFlag; if len(nick) == 0 { nick = "ABHI" }
    const nick = options.nick || 'ABHI'
    const room = options.room

    // Join the chat room
    // Equivalent to: cr, err = p2p.JoinChatRoom(ctx, ps, h.ID(), nick, room)
    chatRoom = await joinChatRoom(
        node.services.pubsub,
        peerId,
        nick,
        room
    )
    console.log(`Joined chat room: ${room} as ${nick}`)

    // Open log file for message logging
    // Equivalent to: f, err := os.OpenFile("logs.txt", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
    const logPath = join(__dirname, 'logs.txt')
    const logStream = fs.createWriteStream(logPath, { flags: 'a' })

    // Handle incoming messages
    // Equivalent to Go's goroutine: for msg := range cr.Messages { ... }
    chatRoom.on('message', (msg) => {
        const timestamp = new Date().toLocaleString()
        const text = `Received message at ${timestamp} from ${msg.senderNick}: ${msg.message}`

        storeMessage(text)
        console.log(text)

        // Write to log file
        logStream.write(text + '\n')
    })

    // Start HTTP server if enabled
    // Equivalent to Go's: if *httpServerRun { go func() { ... }() }
    if (options.enableHttp) {
        const app = express()
        app.use(cors())
        app.use(express.json())

        // GET /messages - Returns all messages
        // Equivalent to Go's GetMessages handler
        app.get('/messages', (req, res) => {
            res.json(messageArr)
        })

        // POST /send - Sends a message
        // Equivalent to Go's PostMessage handler
        app.post('/send', async (req, res) => {
            const { message } = req.body

            if (!message || message.trim() === '') {
                return res.status(400).json({ error: 'Message required' })
            }

            try {
                await chatRoom.publish(message)
                storeMessage(message)
                res.sendStatus(200)
            } catch (err) {
                console.error('Sending message failed trying again...', err)
                res.status(500).json({ error: 'Failed to publish' })
            }
        })

        const HTTP_PORT = 3001
        app.listen(HTTP_PORT, () => {
            console.log(`HTTP server running on http://localhost:${HTTP_PORT}`)
        })
    }

    // Send initial test message
    // Equivalent to: err = cr.Publish("Hello from " + h.ID().String())
    console.log('Sending test message...')
    try {
        await chatRoom.publish(`Hello from ${peerId}`)
    } catch (err) {
        console.error('Error publishing:', err)
    }

    // Read from stdin for terminal input
    // Equivalent to Go's: reader := bufio.NewReader(os.Stdin) + for loop
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: false
    })

    rl.on('line', async (line) => {
        if (line.trim() === '') return

        try {
            await chatRoom.publish(line)
        } catch (err) {
            console.error('Sending message failed trying again...')
            try {
                await chatRoom.publish(line)
            } catch (retryErr) {
                console.error('Retry failed:', retryErr)
            }
        }
    })

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
        console.log('\nShutting down...')
        logStream.end()
        await chatRoom.leave()
        await node.stop()
        process.exit(0)
    })

    process.on('SIGTERM', async () => {
        console.log('\nShutting down...')
        logStream.end()
        await chatRoom.leave()
        await node.stop()
        process.exit(0)
    })

    console.log('\nReady! Type a message and press Enter to send.')
}

// Run main
main().catch((err) => {
    console.error('Fatal error:', err)
    process.exit(1)
})
