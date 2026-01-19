import { createLibp2p } from 'libp2p'
import { tcp } from '@libp2p/tcp'
import { noise } from '@chainsafe/libp2p-noise'
import { yamux } from '@chainsafe/libp2p-yamux'
import { identify } from '@libp2p/identify'

/**
 * Creates a libp2p host on the specified port.
 * Equivalent to internal/p2p/host.go CreateHost function.
 * 
 * @param {string} port - Port number to listen on
 * @returns {Promise<{node: Libp2p, connectionString: string}>}
 */
export async function createHost(port) {
    const listenAddr = `/ip4/0.0.0.0/tcp/${port}`

    const node = await createLibp2p({
        addresses: {
            listen: [listenAddr]
        },
        transports: [tcp()],
        connectionEncrypters: [noise()],
        streamMuxers: [yamux()],
        services: {
            identify: identify()
        }
    })

    await node.start()

    const peerId = node.peerId.toString()
    const connectionString = `/ip4/127.0.0.1/tcp/${port}/p2p/${peerId}`

    console.log('Hello, my Peer ID is:', peerId)
    console.log('Listening on:', listenAddr)
    console.log('My host Address:', node.getMultiaddrs().map(a => a.toString()))

    return { node, connectionString }
}
