import { z } from 'zod';

// Product validation schema
export const ProductSchema = z.object({
  id: z.string().min(1, 'Product ID is required'),
  name: z.string().min(1, 'Product name is required').max(200, 'Product name too long'),
  description: z.string().min(1, 'Product description is required').max(1000, 'Description too long'),
  price: z.number().int().positive('Price must be positive').min(1, 'Price must be at least 1 cent'),
  category: z.string().min(1, 'Category is required').max(50, 'Category name too long'),
  imageUrl: z.string().url('Invalid image URL'),
  inStock: z.boolean(),
  createdAt: z.string().datetime('Invalid created date format'),
  updatedAt: z.string().datetime('Invalid updated date format')
});

// Cart item validation schema
export const CartItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().positive('Quantity must be positive').max(99, 'Quantity cannot exceed 99'),
  price: z.number().int().positive('Price must be positive'),
  name: z.string().min(1, 'Product name is required').max(200, 'Product name too long')
});

// Add to cart request validation
export const AddToCartRequestSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().positive('Quantity must be positive').max(99, 'Quantity cannot exceed 99')
});

// Customer info validation schema
export const CustomerInfoSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  email: z.string().email('Invalid email format').max(255, 'Email too long'),
  address: z.object({
    street: z.string().min(1, 'Street address is required').max(200, 'Street address too long'),
    city: z.string().min(1, 'City is required').max(100, 'City name too long'),
    state: z.string().min(2, 'State is required').max(50, 'State name too long'),
    zipCode: z.string().regex(/^\d{5}(-\d{4})?$/, 'Invalid ZIP code format')
  })
});

// Create order request validation
export const CreateOrderRequestSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  customerInfo: CustomerInfoSchema
});

// Validation utility function
export function validateData<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    } else {
      const errorMessage = result.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');
      return { success: false, error: errorMessage };
    }
  } catch (error) {
    return { success: false, error: 'Validation error occurred' };
  }
}