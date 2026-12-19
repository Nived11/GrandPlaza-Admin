import axiosInstance from "@/lib/axios";

export interface SiteSettings {
  id?: number;
  restaurant_name: string;
  email_address: string;
  phone_number: string;
  physical_address: string;
  address_type?: string;
  latitude: number | string;
  longitude: number | string;
  delivery_radius: number | string;
  deliveryRadius?: number | string;
  base_delivery_charge?: number | string;
  base_delivery_distance?: number | string;
  per_km_charge?: number | string;
  free_delivery_threshold?: number | string | null;
  baseDeliveryCharge?: number | string;
  baseDeliveryDistance?: number | string;
  perKmCharge?: number | string;
  freeDeliveryThreshold?: number | string | null;
  gst_percent?: number | string;
  prep_time_minutes?: number | string;
  minutes_per_km?: number | string;
  extra_delivery_minutes?: number | string;
  footer_description: string;
  working_hours_mon_sat: string;
  working_hours_sunday: string;
  opening_time: string | null;
  closing_time: string | null;
  is_manually_open: boolean;
  is_open?: boolean;
  is_cod_enabled?: boolean;
  isCodEnabled?: boolean;
  instagram_url: string;
  facebook_url: string;
  twitter_url: string;
  whatsapp_url: string;
  offer_title?: string;
  offerTitle?: string;
  offer_subtitle?: string;
  offerSubtitle?: string;
  offer_badge_text?: string;
  offerBadgeText?: string;
  offer_banner_image?: string | null;
  offerBannerImage?: string | null;
  is_offer_card_active?: boolean;
  isOfferCardActive?: boolean;
  celebration_mode?: boolean;
  celebrationMode?: boolean;
  celebration_theme?: string;
  celebrationTheme?: string;
}

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
  is_active: boolean;
  created_at?: string;
}

// Site Settings APIs
export const getSiteSettingsApi = async () => {
  const response = await axiosInstance.get(`/settings/site-settings?_t=${Date.now()}`, {
    headers: { "Cache-Control": "no-cache" },
  });
  return response.data;
};

export const updateSiteSettingsApi = async (data: Partial<SiteSettings> | FormData) => {
  const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
  const response = await axiosInstance.patch(
    "/settings/site-settings",
    data,
    isFormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined
  );
  return response.data;
};

// FAQ APIs
export const getFaqsApi = async () => {
  const response = await axiosInstance.get("/faq/faqs");
  return response.data;
};

export const createFaqApi = async (data: {
  question: string;
  answer: string;
  is_active?: boolean;
}) => {
  const response = await axiosInstance.post("/faq/faqs", data);
  return response.data;
};

export const updateFaqApi = async (
  id: number,
  data: Partial<{ question: string; answer: string; is_active: boolean }>
) => {
  const response = await axiosInstance.patch(`/faq/faqs/${id}`, data);
  return response.data;
};

export const deleteFaqApi = async (id: number) => {
  const response = await axiosInstance.delete(`/faq/faqs/${id}`);
  return response.data;
};
