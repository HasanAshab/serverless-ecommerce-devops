import { jest } from '@jest/globals';
import { 
  validateProductData, 
  batchWriteProducts, 
  getProductStats, 
  clearAllProducts 
} from '../data-seeder-utils.js';

describe('Data Seeder Utils', () => {
  describe('validateProductData', () => {
    test('should validate correct product data', () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: 1000,
          category: 'electronics',
          imageUrl: 'https://example.com/image.jpg',
          inStock: true
        }
      ];

      expect(() => validateProductData(products)).not.toThrow();
    });

    test('should throw error for missing required fields', () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product'
          // Missing other required fields
        }
      ];

      expect(() => validateProductData(products)).toThrow('missing required field');
    });

    test('should throw error for invalid price', () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: -100, // Invalid negative price
          category: 'electronics',
          imageUrl: 'https://example.com/image.jpg',
          inStock: true
        }
      ];

      expect(() => validateProductData(products)).toThrow('invalid price');
    });

    test('should throw error for invalid category', () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: 1000,
          category: 'invalid-category', // Invalid category
          imageUrl: 'https://example.com/image.jpg',
          inStock: true
        }
      ];

      expect(() => validateProductData(products)).toThrow('invalid category');
    });

    test('should throw error for invalid inStock value', () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: 1000,
          category: 'electronics',
          imageUrl: 'https://example.com/image.jpg',
          inStock: 'yes' // Should be boolean
        }
      ];

      expect(() => validateProductData(products)).toThrow('invalid inStock value');
    });
  });

  describe('batchWriteProducts', () => {
    const mockDocClient = {
      send: jest.fn()
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    test('should successfully write products in batches', async () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product 1',
          description: 'Test Description 1',
          price: 1000,
          category: 'electronics',
          imageUrl: 'https://example.com/image1.jpg',
          inStock: true
        },
        {
          id: 'test-002',
          name: 'Test Product 2',
          description: 'Test Description 2',
          price: 2000,
          category: 'clothing',
          imageUrl: 'https://example.com/image2.jpg',
          inStock: false
        }
      ];

      mockDocClient.send.mockResolvedValue({});

      const results = await batchWriteProducts(mockDocClient, 'test-table', products);

      expect(results).toHaveLength(1); // Should be 1 batch for 2 products
      expect(results[0]).toEqual({
        batchIndex: 0,
        itemsProcessed: 2,
        unprocessedItems: {}
      });
      expect(mockDocClient.send).toHaveBeenCalledTimes(1);
    });

    test('should handle unprocessed items', async () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: 1000,
          category: 'electronics',
          imageUrl: 'https://example.com/image.jpg',
          inStock: true
        }
      ];

      mockDocClient.send.mockResolvedValue({
        UnprocessedItems: {
          'test-table': [{ PutRequest: { Item: { id: 'test-001' } } }]
        }
      });

      const results = await batchWriteProducts(mockDocClient, 'test-table', products);

      expect(results[0].unprocessedItems).toEqual({
        'test-table': [{ PutRequest: { Item: { id: 'test-001' } } }]
      });
    });

    test('should retry on failure', async () => {
      const products = [
        {
          id: 'test-001',
          name: 'Test Product',
          description: 'Test Description',
          price: 1000,
          category: 'electronics',
          imageUrl: 'https://example.com/image.jpg',
          inStock: true
        }
      ];

      // First call fails, second succeeds
      mockDocClient.send
        .mockRejectedValueOnce(new Error('Temporary failure'))
        .mockResolvedValueOnce({});

      const results = await batchWriteProducts(mockDocClient, 'test-table', products);

      expect(results).toHaveLength(1);
      expect(mockDocClient.send).toHaveBeenCalledTimes(2);
    });
  });

  describe('getProductStats', () => {
    const mockDocClient = {
      send: jest.fn()
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    test('should calculate correct product statistics', async () => {
      const mockProducts = [
        { category: 'electronics', inStock: true, price: 1000 },
        { category: 'electronics', inStock: false, price: 2000 },
        { category: 'clothing', inStock: true, price: 500 }
      ];

      mockDocClient.send.mockResolvedValue({
        Items: mockProducts
      });

      const stats = await getProductStats(mockDocClient, 'test-table');

      expect(stats).toEqual({
        totalProducts: 3,
        byCategory: {
          electronics: 2,
          clothing: 1
        },
        inStock: 2,
        outOfStock: 1,
        averagePrice: 1167, // (1000 + 2000 + 500) / 3 = 1166.67 rounded
        priceRange: {
          min: 500,
          max: 2000
        }
      });
    });

    test('should handle empty table', async () => {
      mockDocClient.send.mockResolvedValue({
        Items: []
      });

      const stats = await getProductStats(mockDocClient, 'test-table');

      expect(stats).toEqual({
        totalProducts: 0,
        byCategory: {},
        inStock: 0,
        outOfStock: 0,
        averagePrice: 0,
        priceRange: {
          min: 0,
          max: 0
        }
      });
    });
  });

  describe('clearAllProducts', () => {
    const mockDocClient = {
      send: jest.fn()
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    test('should clear all products successfully', async () => {
      const mockItems = [
        { id: 'test-001' },
        { id: 'test-002' },
        { id: 'test-003' }
      ];

      // First call returns items to delete
      mockDocClient.send.mockResolvedValueOnce({
        Items: mockItems
      });
      // Second call deletes the items
      mockDocClient.send.mockResolvedValueOnce({});

      const result = await clearAllProducts(mockDocClient, 'test-table');

      expect(result).toEqual({ deletedCount: 3 });
      expect(mockDocClient.send).toHaveBeenCalledTimes(2);
    });

    test('should handle empty table', async () => {
      mockDocClient.send.mockResolvedValue({
        Items: []
      });

      const result = await clearAllProducts(mockDocClient, 'test-table');

      expect(result).toEqual({ deletedCount: 0 });
      expect(mockDocClient.send).toHaveBeenCalledTimes(1); // Only scan, no delete
    });
  });
});