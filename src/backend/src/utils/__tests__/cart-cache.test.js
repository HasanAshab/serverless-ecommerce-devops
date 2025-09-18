/**
 * Unit tests for Cart Cache Service
 */

import cartCacheService from '../cart-cache.js'
import redisClient from '../redis-client.js'

// Mock the redis client
jest.mock('../redis-client.js', () => ({
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  ping: jest.fn(),
  getClient: jest.fn()
}))

describe('CartCacheService', () => {
  const mockSessionId = 'test-session-123'
  const mockCartData = {
    sessionId: mockSessionId,
    items: [
      {
        productId: 'prod-1',
        name: 'Test Product',
        price: 1999,
        quantity: 2
      }
    ],
    totalAmount: 3998,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('cacheCart', () => {
    it('should cache cart data with TTL', async () => {
      redisClient.set.mockResolvedValue(true)
      
      const result = await cartCacheService.cacheCart(mockSessionId, mockCartData)
      
      expect(result).toBe(true)
      expect(redisClient.set).toHaveBeenCalledWith(
        'cart:test-session-123',
        expect.objectContaining({
          ...mockCartData,
          cachedAt: expect.any(String),
          ttl: 86400 // 24 hours
        }),
        86400
      )
    })

    it('should handle cache errors gracefully', async () => {
      redisClient.set.mockRejectedValue(new Error('Cache error'))
      
      const result = await cartCacheService.cacheCart(mockSessionId, mockCartData)
      
      expect(result).toBe(false)
    })
  })

  describe('getCachedCart', () => {
    it('should return cached cart data without metadata', async () => {
      const cachedData = {
        ...mockCartData,
        cachedAt: '2024-01-01T00:00:00.000Z',
        ttl: 86400
      }
      redisClient.get.mockResolvedValue(cachedData)
      
      const result = await cartCacheService.getCachedCart(mockSessionId)
      
      expect(result).toEqual(mockCartData)
      expect(redisClient.get).toHaveBeenCalledWith('cart:test-session-123')
    })

    it('should return null for cache miss', async () => {
      redisClient.get.mockResolvedValue(null)
      
      const result = await cartCacheService.getCachedCart(mockSessionId)
      
      expect(result).toBeNull()
    })

    it('should handle cache errors gracefully', async () => {
      redisClient.get.mockRejectedValue(new Error('Cache error'))
      
      const result = await cartCacheService.getCachedCart(mockSessionId)
      
      expect(result).toBeNull()
    })
  })

  describe('updateCachedCart', () => {
    it('should update existing cached cart with preserved TTL', async () => {
      redisClient.exists.mockResolvedValue(1)
      redisClient.ttl.mockResolvedValue(3600)
      redisClient.set.mockResolvedValue(true)
      
      const result = await cartCacheService.updateCachedCart(mockSessionId, mockCartData)
      
      expect(result).toBe(true)
      expect(redisClient.set).toHaveBeenCalledWith(
        'cart:test-session-123',
        expect.objectContaining({
          ...mockCartData,
          cachedAt: expect.any(String),
          ttl: 3600
        }),
        3600
      )
    })

    it('should create new cache entry if not exists', async () => {
      redisClient.exists.mockResolvedValue(0)
      redisClient.set.mockResolvedValue(true)
      
      const result = await cartCacheService.updateCachedCart(mockSessionId, mockCartData)
      
      expect(result).toBe(true)
    })
  })

  describe('removeCachedCart', () => {
    it('should remove cached cart', async () => {
      redisClient.del.mockResolvedValue(1)
      
      const result = await cartCacheService.removeCachedCart(mockSessionId)
      
      expect(result).toBe(true)
      expect(redisClient.del).toHaveBeenCalledWith('cart:test-session-123')
    })

    it('should return false if cart not found', async () => {
      redisClient.del.mockResolvedValue(0)
      
      const result = await cartCacheService.removeCachedCart(mockSessionId)
      
      expect(result).toBe(false)
    })
  })

  describe('addItemToCache', () => {
    it('should add new item to cached cart', async () => {
      const existingCart = {
        ...mockCartData,
        items: []
      }
      
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(existingCart)
      cartCacheService.updateCachedCart = jest.fn().mockResolvedValue(true)
      
      const newItem = {
        productId: 'prod-2',
        name: 'New Product',
        price: 999,
        quantity: 1
      }
      
      const result = await cartCacheService.addItemToCache(mockSessionId, newItem)
      
      expect(result).toBe(true)
      expect(cartCacheService.updateCachedCart).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          items: [newItem],
          totalAmount: 999,
          updatedAt: expect.any(String)
        })
      )
    })

    it('should update existing item quantity', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(mockCartData)
      cartCacheService.updateCachedCart = jest.fn().mockResolvedValue(true)
      
      const existingItem = {
        productId: 'prod-1',
        name: 'Test Product',
        price: 1999,
        quantity: 1
      }
      
      const result = await cartCacheService.addItemToCache(mockSessionId, existingItem)
      
      expect(result).toBe(true)
      expect(cartCacheService.updateCachedCart).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          items: expect.arrayContaining([
            expect.objectContaining({
              productId: 'prod-1',
              quantity: 3 // 2 + 1
            })
          ]),
          totalAmount: 5997, // 3 * 1999
          updatedAt: expect.any(String)
        })
      )
    })

    it('should return false if cart not in cache', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(null)
      
      const result = await cartCacheService.addItemToCache(mockSessionId, {})
      
      expect(result).toBe(false)
    })
  })

  describe('removeItemFromCache', () => {
    it('should remove item from cached cart', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(mockCartData)
      cartCacheService.updateCachedCart = jest.fn().mockResolvedValue(true)
      
      const result = await cartCacheService.removeItemFromCache(mockSessionId, 'prod-1')
      
      expect(result).toBe(true)
      expect(cartCacheService.updateCachedCart).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          items: [],
          totalAmount: 0,
          updatedAt: expect.any(String)
        })
      )
    })

    it('should return false if cart not in cache', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(null)
      
      const result = await cartCacheService.removeItemFromCache(mockSessionId, 'prod-1')
      
      expect(result).toBe(false)
    })
  })

  describe('updateItemQuantityInCache', () => {
    it('should update item quantity', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(mockCartData)
      cartCacheService.updateCachedCart = jest.fn().mockResolvedValue(true)
      
      const result = await cartCacheService.updateItemQuantityInCache(mockSessionId, 'prod-1', 5)
      
      expect(result).toBe(true)
      expect(cartCacheService.updateCachedCart).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          items: expect.arrayContaining([
            expect.objectContaining({
              productId: 'prod-1',
              quantity: 5
            })
          ]),
          totalAmount: 9995, // 5 * 1999
          updatedAt: expect.any(String)
        })
      )
    })

    it('should remove item when quantity is 0', async () => {
      cartCacheService.getCachedCart = jest.fn().mockResolvedValue(mockCartData)
      cartCacheService.updateCachedCart = jest.fn().mockResolvedValue(true)
      
      const result = await cartCacheService.updateItemQuantityInCache(mockSessionId, 'prod-1', 0)
      
      expect(result).toBe(true)
      expect(cartCacheService.updateCachedCart).toHaveBeenCalledWith(
        mockSessionId,
        expect.objectContaining({
          items: [],
          totalAmount: 0,
          updatedAt: expect.any(String)
        })
      )
    })
  })

  describe('extendCartTTL', () => {
    it('should extend cart TTL', async () => {
      redisClient.expire.mockResolvedValue(1)
      
      const result = await cartCacheService.extendCartTTL(mockSessionId, 7200)
      
      expect(result).toBe(true)
      expect(redisClient.expire).toHaveBeenCalledWith('cart:test-session-123', 7200)
    })

    it('should use default TTL if not specified', async () => {
      redisClient.expire.mockResolvedValue(1)
      
      await cartCacheService.extendCartTTL(mockSessionId)
      
      expect(redisClient.expire).toHaveBeenCalledWith('cart:test-session-123', 86400)
    })
  })

  describe('getCartTTL', () => {
    it('should return cart TTL', async () => {
      redisClient.ttl.mockResolvedValue(3600)
      
      const result = await cartCacheService.getCartTTL(mockSessionId)
      
      expect(result).toBe(3600)
      expect(redisClient.ttl).toHaveBeenCalledWith('cart:test-session-123')
    })
  })

  describe('healthCheck', () => {
    it('should return healthy status', async () => {
      redisClient.ping.mockResolvedValue('PONG')
      
      const result = await cartCacheService.healthCheck()
      
      expect(result).toEqual({
        status: 'healthy',
        timestamp: expect.any(String),
        service: 'cart-cache'
      })
    })

    it('should return unhealthy status on error', async () => {
      redisClient.ping.mockRejectedValue(new Error('Connection failed'))
      
      const result = await cartCacheService.healthCheck()
      
      expect(result).toEqual({
        status: 'unhealthy',
        error: 'Connection failed',
        timestamp: expect.any(String),
        service: 'cart-cache'
      })
    })
  })

  describe('clearAllCartCache', () => {
    it('should clear all cart cache entries', async () => {
      const mockClient = {
        keys: jest.fn().mockResolvedValue(['cart:session1', 'cart:session2'])
      }
      redisClient.getClient.mockResolvedValue(mockClient)
      redisClient.del.mockResolvedValue(2)
      
      const result = await cartCacheService.clearAllCartCache()
      
      expect(result).toBe(2)
      expect(mockClient.keys).toHaveBeenCalledWith('cart:*')
    })

    it('should return 0 if no cache entries found', async () => {
      const mockClient = {
        keys: jest.fn().mockResolvedValue([])
      }
      redisClient.getClient.mockResolvedValue(mockClient)
      
      const result = await cartCacheService.clearAllCartCache()
      
      expect(result).toBe(0)
    })
  })
})