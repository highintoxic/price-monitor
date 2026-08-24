export type Marketplace = 'amazon' | 'flipkart' | 'myntra';
export type PriceType = 'final_public_price' | 'displayed_product_price' | 'unavailable';

export type PriceCheckContext = { pincode: string };
export type SearchContext = { pincode: string };

export type ProductSnapshot = {
  marketplace: Marketplace;
  url: string;
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  priceType: PriceType;
  deliveryCharge: number | null;
  availability: boolean;
  rawStatus: string;
};

export type SearchResult = {
  marketplace: Marketplace;
  url: string;
  title: string;
  imageUrl: string | null;
  price: number | null;
};

export interface RetailerAdapter {
  supports(url: string): boolean;
  getProduct(url: string, context: PriceCheckContext): Promise<ProductSnapshot>;
  search(query: string, context: SearchContext): Promise<SearchResult[]>;
}
