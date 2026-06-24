// This matches the structure of your Supabase table
export interface WatchlistItem {
  id: number;
  title: string;
  watched: boolean;
  created_at: string;
  user_id: string;
  // Additional fields for enhanced display
  poster?: string;
  rating?: number;
  about?: string;
  notes?: string;
  user_rating?: number;
}

export interface RecommendationMovie {
  id: number;
  title: string;
  poster_path: string | null;
  release_date?: string;
  vote_average?: number;
  overview?: string;
}

