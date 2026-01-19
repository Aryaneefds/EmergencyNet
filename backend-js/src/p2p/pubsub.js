import { EventEmitter } from 'events'

/**
 * ChatRoom buffer size for incoming messages.
 * Equivalent to Go's ChatRoomBufSize constant.
 */
const CHAT_ROOM_BUF_SIZE = 128

/**
 * Generates the topic name for a chat room.
 * @param {string} roomName - The room name
 * @returns {string} The full topic name
 */
function topicName(roomName) {
    return `chat-room:${roomName}`
}

/**
 * ChatRoom represents a subscription to a single PubSub topic.
 * Equivalent to internal/p2p/pubsub.go ChatRoom struct.
 * 
 * Messages can be published to the topic with ChatRoom.publish(),
 * and received messages are emitted via the 'message' event.
 */
export class ChatRoom extends EventEmitter {
    /**
     * @param {Object} pubsub - The libp2p pubsub service
     * @param {string} selfId - This node's peer ID as string
     * @param {string} nickname - Nickname to display in chat
     * @param {string} roomName - Name of the chat room
     */
    constructor(pubsub, selfId, nickname, roomName) {
        super()
        this.pubsub = pubsub
        this.selfId = selfId
        this.nickname = nickname
        this.roomName = roomName
        this.topicName = topicName(roomName)
        this.messageHandler = null
    }

    /**
     * Joins the chat room by subscribing to the topic.
     * Equivalent to Go's JoinChatRoom function.
     */
    async join() {
        // Subscribe to topic
        this.pubsub.subscribe(this.topicName)

        // Create message handler
        this.messageHandler = (event) => {
            if (event.detail.topic !== this.topicName) return

            try {
                const data = new TextDecoder().decode(event.detail.data)
                const msg = JSON.parse(data)

                // Only forward messages delivered by others
                // Equivalent to Go's: if msg.ReceivedFrom == cr.self { continue }
                if (msg.senderId === this.selfId) {
                    return
                }

                // Emit message event (equivalent to sending to Messages channel)
                this.emit('message', {
                    message: msg.message,
                    senderId: msg.senderId,
                    senderNick: msg.senderNick
                })
            } catch (e) {
                // Skip invalid messages (equivalent to Go's continue on unmarshal error)
                console.error('Failed to parse message:', e.message)
            }
        }

        // Listen for messages
        this.pubsub.addEventListener('message', this.messageHandler)
    }

    /**
     * Publishes a message to the chat room.
     * Equivalent to Go's ChatRoom.Publish method.
     * 
     * @param {string} message - The message to send
     */
    async publish(message) {
        const msg = {
            message: message,
            senderId: this.selfId,
            senderNick: this.nickname
        }

        const msgBytes = new TextEncoder().encode(JSON.stringify(msg))
        await this.pubsub.publish(this.topicName, msgBytes)
    }

    /**
     * Leaves the chat room and cleans up.
     */
    async leave() {
        if (this.messageHandler) {
            this.pubsub.removeEventListener('message', this.messageHandler)
        }
        this.pubsub.unsubscribe(this.topicName)
        this.removeAllListeners()
    }
}

/**
 * Joins a chat room and returns the ChatRoom instance.
 * Equivalent to Go's JoinChatRoom function.
 * 
 * @param {Object} pubsub - The libp2p pubsub service
 * @param {string} selfId - This node's peer ID as string
 * @param {string} nickname - Nickname to display in chat
 * @param {string} roomName - Name of the chat room
 * @returns {Promise<ChatRoom>} The joined chat room
 */
export async function joinChatRoom(pubsub, selfId, nickname, roomName) {
    const chatRoom = new ChatRoom(pubsub, selfId, nickname, roomName)
    await chatRoom.join()
    return chatRoom
}
