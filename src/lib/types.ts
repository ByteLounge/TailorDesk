export type OrderStatus =
  | "Pending"
  | "In Progress"
  | "Ready for Delivery"
  | "Delivered"
  | "Cancelled";

export type PaymentMethod = "Cash" | "UPI" | "Bank Transfer" | "Other";

export type PaymentStatus = "Unpaid" | "Partially Paid" | "Fully Paid";

export type MeasurementUnit = "in" | "cm";

export interface Shop {
  id: string;
  name: string;
  owner_id: string;
  phone: string | null;
  address: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  customer_code: string;
  full_name: string;
  phone: string;
  alternate_phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  shop_id: string;
  customer_id: string;
  order_number: string;
  order_date: string;
  delivery_date: string | null;
  status: OrderStatus;
  total_amount: number;
  notes: string | null;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
  customer?: Pick<Customer, "id" | "full_name" | "phone" | "customer_code">;
  order_items?: OrderItem[];
  payments?: Payment[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  garment_type: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
  fabric_details: string | null;
  notes: string | null;
  created_at: string;
  order_measurements?: OrderMeasurement[];
}

export interface MeasurementRecord {
  id: string;
  shop_id: string;
  customer_id: string;
  garment_type: string;
  measurement_unit: MeasurementUnit;
  measurements: Record<string, string>;
  notes: string | null;
  recorded_at: string;
}

export interface OrderMeasurement {
  id: string;
  order_item_id: string;
  measurement_id: string | null;
  measurement_snapshot: Record<string, string>;
  measurement_unit: MeasurementUnit;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  notes: string | null;
  created_at: string;
}

export interface OrderPhoto {
  id: string;
  shop_id: string;
  order_id: string;
  customer_id: string;
  order_item_id: string | null;
  storage_path: string;
  caption: string | null;
  uploaded_at: string;
  signedUrl?: string;
}

export interface ActivityLog {
  id: string;
  shop_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  created_at: string;
}

export const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "In Progress",
  "Ready for Delivery",
  "Delivered",
  "Cancelled",
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Other",
];

export const GARMENT_TYPES = [
  "Shirt",
  "Pant",
  "Suit",
  "Kurta",
  "Blouse",
  "Dress",
  "Skirt",
  "Salwar",
  "Other",
] as const;

export const MEASUREMENT_TEMPLATES: Record<string, string[]> = {
  Shirt: [
    "Chest",
    "Shoulder",
    "Sleeve Length",
    "Shirt Length",
    "Neck",
    "Waist",
    "Bicep",
    "Cuff",
    "Armhole",
  ],
  Pant: [
    "Waist",
    "Hip",
    "Length",
    "Thigh",
    "Knee",
    "Bottom Opening",
    "Crotch",
    "Inseam",
  ],
  Blouse: [
    "Bust",
    "Waist",
    "Shoulder",
    "Sleeve Length",
    "Blouse Length",
    "Armhole",
    "Neck Depth",
    "Front Neck",
    "Back Neck",
  ],
  Kurta: [
    "Chest",
    "Shoulder",
    "Sleeve Length",
    "Length",
    "Waist",
    "Hip",
    "Neck",
    "Armhole",
  ],
  Suit: [
    "Chest",
    "Shoulder",
    "Sleeve Length",
    "Jacket Length",
    "Waist",
    "Hip",
    "Pant Length",
    "Inseam",
  ],
  Dress: ["Bust", "Waist", "Hip", "Shoulder", "Sleeve Length", "Dress Length"],
  Skirt: ["Waist", "Hip", "Length"],
  Salwar: ["Waist", "Hip", "Length", "Bottom Opening", "Crotch"],
};
