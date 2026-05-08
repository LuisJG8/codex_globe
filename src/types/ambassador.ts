export interface AmbassadorLink {
  label: string;
  url: string;
}

export interface Ambassador {
  id: string;
  name: string;
  country: string;
  city: string;
  role: string;
  bio: string;
  lat: number;
  lng: number;
  links?: AmbassadorLink[];
  avatar?: string;
}
