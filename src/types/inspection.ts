export type VehicleType = 'car' | 'moto';

export type InspectionStatus = 'pending' | 'ok' | 'warning' | 'critical';

export type CategoryId =
  | 'legal'
  | 'structure'
  | 'exterior'
  | 'engine'
  | 'interior'
  | 'roadtest';

export interface GuideItemTemplate {
  id: string;
  categoryId: CategoryId;
  title: string;
  howToCheck: string;
  redFlags: string;
  requiresPhoto?: boolean;
  applicableTo: 'all' | VehicleType;
}

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  shortName: string;
  icon: string;
  description: string;
}

export interface ItemResult {
  status: InspectionStatus;
  notes: string;
  photos: string[];
  updatedAt?: string;
}

export interface VehicleInfo {
  type: VehicleType;
  plate: string;
  brand: string;
  model: string;
  year: string;
  mileage: string;
  inspectorName: string;
}

export interface InspectionRecord {
  id: string;
  vehicle: VehicleInfo;
  results: Record<string, ItemResult>;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantMessage {
  id: string;
  sender: 'inspector' | 'user';
  text: string;
  timestamp: string;
  tips?: string[];
}
