/**
 * Redis client wrapper with connection pooling and error handling
 * Provides a singleton Redis client instance for cart caching operations
 */

import { createClient } from 'redis'

class RedisClient {
  constructor() {
    this.client = null
    this.isConnected = false
    this.connectionPromise = null
  }

  /**
   * Initialize Redis client with connection pooling
   * Uses environment variables for configuration
   */
  async connect() {
    if (this.connectionPromise) {
      return this.connectionPromise
    }

    this.connectionPromise = this._createConnection()
    return this.connectionPromise
  }

  async _createConnection() {
    if (this.isConnected && this.client) {
      return this.client
    }

    try {
      const redisConfig = {
        socket: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          connectTimeout: 5000,
          lazyConnect: true
        },
        // Connection pool settings
        pool: {
          min: 1,
          max: 10
        },
        // Retry configuration
        retry_unfulfilled_commands: true,
        retry_delay_on_cluster_down: 100,
        retry_delay_on_failover: 50,
        max_attempts: 3
      }

      // Add authentication if provided
      if (process.env.REDIS_AUTH_TOKEN) {
        redisConfig.password = process.env.REDIS_AUTH_TOKEN
      }

      // Enable TLS for ElastiCache in production
      if (process.env.REDIS_TLS_ENABLED === 'true') {
        redisConfig.socket.tls = true
      }

      this.client = createClient(redisConfig)

      // Set up error handlers
      this.client.on('error', (err) => {
        console.error('Redis Client Error:', err)
        this.isConnected = false
      })

      this.client.on('connect', () => {
        console.log('Redis Client Connected')
        this.isConnected = true
      })

      this.client.on('ready', () => {
        console.log('Redis Client Ready')
      })

      this.client.on('end', () => {
        console.log('Redis Client Disconnected')
        this.isConnected = false
      })

      await this.client.connect()
      return this.client
    } catch (error) {
      console.error('Failed to connect to Redis:', error)
      this.isConnected = false
      this.connectionPromise = null
      throw error
    }
  }

  /**
   * Get the Redis client instance
   * Automatically connects if not already connected
   */
  async getClient() {
    if (!this.isConnected || !this.client) {
      await this.connect()
    }
    return this.client
  }

  /**
   * Set a key-value pair with optional TTL
   */
  async set(key, value, ttlSeconds = null) {
    try {
      const client = await this.getClient()
      const serializedValue = JSON.stringify(value)
      
      if (ttlSeconds) {
        return await client.setEx(key, ttlSeconds, serializedValue)
      } else {
        return await client.set(key, serializedValue)
      }
    } catch (error) {
      console.error('Redis SET error:', error)
      throw error
    }
  }

  /**
   * Get a value by key
   */
  async get(key) {
    try {
      const client = await this.getClient()
      const value = await client.get(key)
      
      if (value === null) {
        return null
      }
      
      return JSON.parse(value)
    } catch (error) {
      console.error('Redis GET error:', error)
      throw error
    }
  }

  /**
   * Delete a key
   */
  async del(key) {
    try {
      const client = await this.getClient()
      return await client.del(key)
    } catch (error) {
      console.error('Redis DEL error:', error)
      throw error
    }
  }

  /**
   * Check if a key exists
   */
  async exists(key) {
    try {
      const client = await this.getClient()
      return await client.exists(key)
    } catch (error) {
      console.error('Redis EXISTS error:', error)
      throw error
    }
  }

  /**
   * Set TTL for an existing key
   */
  async expire(key, ttlSeconds) {
    try {
      const client = await this.getClient()
      return await client.expire(key, ttlSeconds)
    } catch (error) {
      console.error('Redis EXPIRE error:', error)
      throw error
    }
  }

  /**
   * Get TTL for a key
   */
  async ttl(key) {
    try {
      const client = await this.getClient()
      return await client.ttl(key)
    } catch (error) {
      console.error('Redis TTL error:', error)
      throw error
    }
  }

  /**
   * Gracefully disconnect from Redis
   */
  async disconnect() {
    if (this.client && this.isConnected) {
      try {
        await this.client.quit()
        this.isConnected = false
        this.connectionPromise = null
      } catch (error) {
        console.error('Error disconnecting from Redis:', error)
      }
    }
  }

  /**
   * Health check for Redis connection
   */
  async ping() {
    try {
      const client = await this.getClient()
      return await client.ping()
    } catch (error) {
      console.error('Redis PING error:', error)
      return false
    }
  }
}

// Export singleton instance
const redisClient = new RedisClient()
export default redisClient