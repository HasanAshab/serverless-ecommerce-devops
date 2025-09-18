export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;           // In cents
  category: string;
  imageUrl: string;
  inStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductListResponse {
  products: Product[];
  pagination?: {
    nextToken?: string;
    hasMore: boolean;
    total?: number;
  };
}

export interface ProductDetailResponse {
  product: Product;
}