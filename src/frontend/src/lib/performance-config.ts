/**
 * Performance optimization configuration for the frontend
 */

// Image optimization settings
export const imageConfig = {
  // Responsive image sizes for different breakpoints
  sizes: {
    mobile: '(max-width: 640px) 100vw',
    tablet: '(max-width: 1024px) 50vw', 
    desktop: '33vw'
  },
  
  // Image quality settings
  quality: {
    thumbnail: 75,
    card: 80,
    detail: 90,
    hero: 95
  },
  
  // Lazy loading configuration
  lazyLoading: {
    rootMargin: '50px',
    threshold: 0.1
  },
  
  // Placeholder blur data URL
  blurDataURL: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k='
};

// API caching configuration
export const cacheConfig = {
  // React Query cache times (in milliseconds)
  staleTime: {
    products: 5 * 60 * 1000,      // 5 minutes
    productDetail: 10 * 60 * 1000, // 10 minutes
    cart: 0,                       // Always fresh
    orders: 30 * 60 * 1000        // 30 minutes
  },
  
  cacheTime: {
    products: 10 * 60 * 1000,     // 10 minutes
    productDetail: 30 * 60 * 1000, // 30 minutes
    cart: 5 * 60 * 1000,          // 5 minutes
    orders: 60 * 60 * 1000        // 1 hour
  },
  
  // Browser cache headers
  browserCache: {
    static: 'public, max-age=31536000, immutable', // 1 year for static assets
    api: 'public, max-age=300',                     // 5 minutes for API responses
    dynamic: 'no-cache'                             // No cache for dynamic content
  }
};

// Performance monitoring thresholds
export const performanceThresholds = {
  // Core Web Vitals targets
  lcp: 2500,        // Largest Contentful Paint (ms)
  fid: 100,         // First Input Delay (ms)
  cls: 0.1,         // Cumulative Layout Shift
  
  // Custom metrics
  apiResponse: 1000,  // API response time (ms)
  imageLoad: 2000,    // Image load time (ms)
  pageLoad: 3000      // Total page load time (ms)
};

// Bundle optimization settings
export const bundleConfig = {
  // Code splitting points
  splitPoints: [
    'pages',
    'components',
    'vendor'
  ],
  
  // Chunk size limits (bytes)
  maxChunkSize: 244 * 1024, // 244KB
  
  // Preload critical resources
  preload: [
    '/fonts/inter-var.woff2',
    '/api/products?limit=20'
  ],
  
  // Prefetch non-critical resources
  prefetch: [
    '/cart',
    '/checkout'
  ]
};

// Service Worker configuration
export const serviceWorkerConfig = {
  // Cache strategies
  strategies: {
    static: 'CacheFirst',
    api: 'NetworkFirst',
    images: 'CacheFirst'
  },
  
  // Cache expiration
  expiration: {
    static: 365 * 24 * 60 * 60, // 1 year (seconds)
    api: 5 * 60,                 // 5 minutes (seconds)
    images: 30 * 24 * 60 * 60    // 30 days (seconds)
  }
};

// Performance monitoring utilities
export const performanceUtils = {
  // Measure and log performance metrics
  measurePerformance: (name: string, fn: () => Promise<any>) => {
    return async (...args: any[]) => {
      const start = performance.now();
      try {
        const result = await fn.apply(null, args);
        const duration = performance.now() - start;
        
        console.log(`[PERFORMANCE] ${name}: ${duration.toFixed(2)}ms`);
        
        // Log to analytics if available
        if (typeof gtag !== 'undefined') {
          gtag('event', 'timing_complete', {
            name,
            value: Math.round(duration)
          });
        }
        
        return result;
      } catch (error) {
        const duration = performance.now() - start;
        console.error(`[PERFORMANCE ERROR] ${name}: ${duration.toFixed(2)}ms`, error);
        throw error;
      }
    };
  },
  
  // Report Core Web Vitals
  reportWebVitals: (metric: any) => {
    console.log(`[WEB VITALS] ${metric.name}: ${metric.value}`);
    
    // Send to analytics
    if (typeof gtag !== 'undefined') {
      gtag('event', metric.name, {
        value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
        event_category: 'Web Vitals',
        event_label: metric.id,
        non_interaction: true
      });
    }
  },
  
  // Lazy load images with Intersection Observer
  lazyLoadImages: () => {
    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            img.src = img.dataset.src || '';
            img.classList.remove('lazy');
            observer.unobserve(img);
          }
        });
      }, imageConfig.lazyLoading);
      
      document.querySelectorAll('img[data-src]').forEach(img => {
        imageObserver.observe(img);
      });
    }
  }
};

export default {
  imageConfig,
  cacheConfig,
  performanceThresholds,
  bundleConfig,
  serviceWorkerConfig,
  performanceUtils
};