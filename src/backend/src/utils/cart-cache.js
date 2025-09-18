/**
 * Cart caching service using Redis for improved performance
 * Manages cart data with TTL and fallback to DynamoDB
 */

import redisClient from './redis-client.js'

class CartCacheService {
  constructor() {
    // Default TTL for cart data (24 hours in seconds)
    this.defaultTTL = 24 * 60 * 60
    this.keyPrefix = 'cart:'
  }

  /**
   * Generate Redis key for cart session
   */
  _getCartKey(sessionId) {
    return `${this.keyPrefix}${sessionId}`
  }

  /**
   * Cache cart data in Redis with TTL
   */
  async cacheCart(sessionId, cartData) {
    try {
      const key = this._getCartKey(sessionId)
      
      // Add cache metadata
      const cacheData = {
        ...cartData,
        cachedAt: new Date().toISOString(),
        ttl: this.defaultTTL
      }

      await redisClient.set(key, cacheData, this.defaultTTL)
      
      console.log(`Cart cached for session: ${sessionId}`)
      return true
    } catch (error) {
      console.error('Failed to cache cart:', error)
      // Don't throw error - caching is optional
      return false
    }
  }

  /**
   * Get cart data from Redis cache
   */
  async getCachedCart(sessionId) {
    try {
      const key = this._getCartKey(sessionId)
      const cachedData = await redisClient.get(key)
      
      if (cachedData) {
        console.log(`Cart cache hit for session: ${sessionId}`)
        
        // Remove cache metadata before returning
        const { cachedAt, ttl, ...cartData } = cachedData
        return cartData
      }
      
      console.log(`Cart cache miss for session: ${sessionId}`)
      return null
    } catch (error) {
      console.error('Failed to get cached cart:', error)
      // Return null on cache failure - will fallback to DynamoDB
      return null
    }
  }

  /**
   * Update cached cart data
   */
  async updateCachedCart(sessionId, cartData) {
    try {
      const key = this._getCartKey(sessionId)
      
      // Check if cart exists in cache
      const exists = await redisClient.exists(key)
      
      if (exists) {
        // Get remaining TTL to preserve it
        const remainingTTL = await redisClient.ttl(key)
        const ttlToUse = remainingTTL > 0 ? remainingTTL : this.defaultTTL
        
        const cacheData = {
          ...cartData,
          cachedAt: new Date().toISOString(),
          ttl: ttlToUse
        }
        
        await redisClient.set(key, cacheData, ttlToUse)
        console.log(`Cart cache updated for session: ${sessionId}`)
        return true
      } else {
        // Cache doesn't exist, create new cache entry
        return await this.cacheCart(sessionId, cartData)
      }
    } catch (error) {
      console.error('Failed to update cached cart:', error)
      return false
    }
  }

  /**
   * Remove cart from cache
   */
  async removeCachedCart(sessionId) {
    try {
      const key = this._getCartKey(sessionId)
      const deleted = await redisClient.del(key)
      
      if (deleted > 0) {
        console.log(`Cart cache removed for session: ${sessionId}`)
        return true
      }
      
      return false
    } catch (error) {
      console.error('Failed to remove cached cart:', error)
      return false
    }
  }

  /**
   * Add item to cached cart
   */
  async addItemToCache(sessionId, item) {
    try {
      const cachedCart = await this.getCachedCart(sessionId)
      
      if (cachedCart) {
        // Find existing item or add new one
        const existingItemIndex = cachedCart.items.findIndex(
          cartItem => cartItem.productId === item.productId
        )
        
        if (existingItemIndex >= 0) {
          // Update existing item quantity
          cachedCart.items[existingItemIndex].quantity += item.quantity
        } else {
          // Add new item
          cachedCart.items.push(item)
        }
        
        // Recalculate total
        cachedCart.totalAmount = cachedCart.items.reduce(
          (total, cartItem) => total + (cartItem.price * cartItem.quantity), 
          0
        )
        
        cachedCart.updatedAt = new Date().toISOString()
        
        return await this.updateCachedCart(sessionId, cachedCart)
      }
      
      return false
    } catch (error) {
      console.error('Failed to add item to cached cart:', error)
      return false
    }
  }

  /**
   * Remove item from cached cart
   */
  async removeItemFromCache(sessionId, productId) {
    try {
      const cachedCart = await this.getCachedCart(sessionId)
      
      if (cachedCart) {
        // Filter out the item
        cachedCart.items = cachedCart.items.filter(
          item => item.productId !== productId
        )
        
        // Recalculate total
        cachedCart.totalAmount = cachedCart.items.reduce(
          (total, cartItem) => total + (cartItem.price * cartItem.quantity), 
          0
        )
        
        cachedCart.updatedAt = new Date().toISOString()
        
        return await this.updateCachedCart(sessionId, cachedCart)
      }
      
      return false
    } catch (error) {
      console.error('Failed to remove item from cached cart:', error)
      return false
    }
  }

  /**
   * Update item quantity in cached cart
   */
  async updateItemQuantityInCache(sessionId, productId, quantity) {
    try {
      const cachedCart = await this.getCachedCart(sessionId)
      
      if (cachedCart) {
        const itemIndex = cachedCart.items.findIndex(
          item => item.productId === productId
        )
        
        if (itemIndex >= 0) {
          if (quantity <= 0) {
            // Remove item if quantity is 0 or negative
            cachedCart.items.splice(itemIndex, 1)
          } else {
            // Update quantity
            cachedCart.items[itemIndex].quantity = quantity
          }
          
          // Recalculate total
          cachedCart.totalAmount = cachedCart.items.reduce(
            (total, cartItem) => total + (cartItem.price * cartItem.quantity), 
            0
          )
          
          cachedCart.updatedAt = new Date().toISOString()
          
          return await this.updateCachedCart(sessionId, cachedCart)
        }
      }
      
      return false
    } catch (error) {
      console.error('Failed to update item quantity in cached cart:', error)
      return false
    }
  }

  /**
   * Extend TTL for cached cart
   */
  async extendCartTTL(sessionId, additionalSeconds = null) {
    try {
      const key = this._getCartKey(sessionId)
      const ttlToAdd = additionalSeconds || this.defaultTTL
      
      const extended = await redisClient.expire(key, ttlToAdd)
      
      if (extended) {
        console.log(`Cart TTL extended for session: ${sessionId}`)
        return true
      }
      
      return false
    } catch (error) {
      console.error('Failed to extend cart TTL:', error)
      return false
    }
  }

  /**
   * Get cart TTL information
   */
  async getCartTTL(sessionId) {
    try {
      const key = this._getCartKey(sessionId)
      return await redisClient.ttl(key)
    } catch (error) {
      console.error('Failed to get cart TTL:', error)
      return -1
    }
  }

  /**
   * Health check for cache service
   */
  async healthCheck() {
    try {
      const pingResult = await redisClient.ping()
      return {
        status: pingResult === 'PONG' ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        service: 'cart-cache'
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString(),
        service: 'cart-cache'
      }
    }
  }

  /**
   * Clear all cart cache (for testing/maintenance)
   */
  async clearAllCartCache() {
    try {
      // This is a simple implementation - in production you might want
      // to use SCAN for better performance with large datasets
      const client = await redisClient.getClient()
      const keys = await client.keys(`${this.keyPrefix}*`)
      
      if (keys.length > 0) {
        const deleted = await redisClient.del(...keys)
        console.log(`Cleared ${deleted} cart cache entries`)
        return deleted
      }
      
      return 0
    } catch (error) {
      console.error('Failed to clear cart cache:', error)
      throw error
    }
  }
}

// Export singleton instance
const cartCacheService = new CartCacheService()
export default cartCacheService