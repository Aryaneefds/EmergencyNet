import { mdns } from '@libp2p/mdns'

/**
 * Creates mDNS configuration for peer discovery.
 * Equivalent to internal/p2p/mdns.go InitMDNS function.
 * 
 * In js-libp2p, mDNS is configured as a peer discovery module
 * in the libp2p configuration, rather than initialized separately.
 * 
 * @param {string} serviceTag - The service tag for mDNS discovery (rendezvous string)
 * @returns {Object} mDNS configuration object for libp2p
 */
export function createMdnsConfig(serviceTag) {
    return mdns({
        serviceTag: serviceTag,
        interval: 1000 // Discovery interval in ms
    })
}
