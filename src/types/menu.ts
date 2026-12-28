export interface MenuItem {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  image: string;
  available: boolean;
  featured: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;

  // Optional so older Firestore menu items remain compatible.
  timeScheduleEnabled?: boolean;
  startTime?: string;
  endTime?: string;

  dateScheduleEnabled?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface MenuFormData {
  name: string;
  category: string;
  description: string;
  price: number;
  image: string;
  available: boolean;
  featured: boolean;

  timeScheduleEnabled: boolean;
  startTime: string;
  endTime: string;

  dateScheduleEnabled: boolean;
  startDate: string;
  endDate: string;
}