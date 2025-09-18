/**
 * Unit tests for Redis client wrapper
 */

import redisClient from '../redis-client.js'

// Mock the redis module
jest.mock('redis', () => ({
  createClient: jest.fn()
}))

describe('RedisClient', () => {
  let mockRedisClient

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()
    
    // Create mock Redis client
    mockRedisClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      on: jest.fn(),
      set: jest.fn().mockResolvedValue('OK'),
      setEx: jest.fn().mockResolvedValue('OK'),
      get: jest.fn().mockResolvedValue(null),
      del: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(1),
      expire: jest.fn().mockResolvedValue(1),
      ttl: jest.fn().mockResolvedValue(3600),
      quit: jest.fn().mockResolvedValue('OK'),
      ping: jest.fn().mockResolvedValue('PONG')
    }

    // Mock createClient to return our mock
    const { createClient } = require('redis')
    createClient.mockReturnValue(mockRedisClient)

    // Reset client state
    redisClient.client = null
    redisClient.isConnected = false
    redisClient.connectionPromise = null
  })

  afterEach(async () => {
    // Clean up connections
    await redisClient.disconnect()
  })

  describe('connect', () => {
    it('should create and connect to Redis client', async () => {
      const client = await redisClient.connect()
      
      expect(client).toBe(mockRedisClient)
      expect(mockRedisClient.connect).toHaveBeenCalled()
      expect(mockRedisClient.on).toHaveBeenCalledWith('error', expect.any(Function))
      expect(mockRedisClient.on).toHaveBeenCalledWith('connect', expect.any(Function))
    })

    it('should reuse existing connection promise', async () => {
      const client1 = await redisClient.connect()
      const client2 = await redisClient.connect()
      
      expect(client1).toBe(client2)
      expect(mockRedisClient.connect).toHaveBeenCalledTimes(1)
    })

    it('should handle connection errors', async () => {
      mockRedisClient.connect.mockRejectedValue(new Error('Connection failed'))
      
      await expect(redisClient.connect()).rejects.toThrow('Connection failed')
    })
  })

  describe('set', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should set key-value pair without TTL', async () => {
      const testData = { test: 'data' }
      
      await redisClient.set('test-key', testData)
      
      expect(mockRedisClient.set).toHaveBeenCalledWith('test-key', JSON.stringify(testData))
    })

    it('should set key-value pair with TTL', async () => {
      const testData = { test: 'data' }
      
      await redisClient.set('test-key', testData, 3600)
      
      expect(mockRedisClient.setEx).toHaveBeenCalledWith('test-key', 3600, JSON.stringify(testData))
    })

    it('should handle set errors', async () => {
      mockRedisClient.set.mockRejectedValue(new Error('Set failed'))
      
      await expect(redisClient.set('test-key', 'value')).rejects.toThrow('Set failed')
    })
  })

  describe('get', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should get and parse JSON value', async () => {
      const testData = { test: 'data' }
      mockRedisClient.get.mockResolvedValue(JSON.stringify(testData))
      
      const result = await redisClient.get('test-key')
      
      expect(result).toEqual(testData)
      expect(mockRedisClient.get).toHaveBeenCalledWith('test-key')
    })

    it('should return null for non-existent key', async () => {
      mockRedisClient.get.mockResolvedValue(null)
      
      const result = await redisClient.get('non-existent-key')
      
      expect(result).toBeNull()
    })

    it('should handle get errors', async () => {
      mockRedisClient.get.mockRejectedValue(new Error('Get failed'))
      
      await expect(redisClient.get('test-key')).rejects.toThrow('Get failed')
    })
  })

  describe('del', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should delete key', async () => {
      await redisClient.del('test-key')
      
      expect(mockRedisClient.del).toHaveBeenCalledWith('test-key')
    })

    it('should handle delete errors', async () => {
      mockRedisClient.del.mockRejectedValue(new Error('Delete failed'))
      
      await expect(redisClient.del('test-key')).rejects.toThrow('Delete failed')
    })
  })

  describe('exists', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should check if key exists', async () => {
      const result = await redisClient.exists('test-key')
      
      expect(result).toBe(1)
      expect(mockRedisClient.exists).toHaveBeenCalledWith('test-key')
    })
  })

  describe('expire', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should set TTL for key', async () => {
      await redisClient.expire('test-key', 3600)
      
      expect(mockRedisClient.expire).toHaveBeenCalledWith('test-key', 3600)
    })
  })

  describe('ttl', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should get TTL for key', async () => {
      const result = await redisClient.ttl('test-key')
      
      expect(result).toBe(3600)
      expect(mockRedisClient.ttl).toHaveBeenCalledWith('test-key')
    })
  })

  describe('ping', () => {
    beforeEach(async () => {
      await redisClient.connect()
      redisClient.isConnected = true
    })

    it('should ping Redis server', async () => {
      const result = await redisClient.ping()
      
      expect(result).toBe('PONG')
      expect(mockRedisClient.ping).toHaveBeenCalled()
    })

    it('should return false on ping error', async () => {
      mockRedisClient.ping.mockRejectedValue(new Error('Ping failed'))
      
      const result = await redisClient.ping()
      
      expect(result).toBe(false)
    })
  })

  describe('disconnect', () => {
    it('should disconnect from Redis', async () => {
      await redisClient.connect()
      redisClient.isConnected = true
      
      await redisClient.disconnect()
      
      expect(mockRedisClient.quit).toHaveBeenCalled()
      expect(redisClient.isConnected).toBe(false)
    })

    it('should handle disconnect when not connected', async () => {
      await redisClient.disconnect()
      
      expect(mockRedisClient.quit).not.toHaveBeenCalled()
    })
  })
})