"use client";

import { createPortal } from "react-dom";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { RecommendationMovie, WatchlistItem } from "@/types";

import Link from "next/link";

// TMDB API Configuration 
const TMDB_API_KEY = "2dca580c2a14b55200e784d157207b4d";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w200";

// Top 10 Recommended Movies with full details
const recommendedMovies = [
  {
    id: 1,
    title: "The Shawshank Redemption",
    year: 1994,
    rating: 9.3,
    poster: "https://image.tmdb.org/t/p/w200/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg",
    about: "Two imprisoned men bond over a number of years, finding solace and eventual redemption through acts of common decency."
  },
  {
    id: 2,
    title: "The Godfather",
    year: 1972,
    rating: 9.2,
    poster: "https://image.tmdb.org/t/p/w200/3bhkrj58Vtu7enYsRolD1fZdja1.jpg",
    about: "The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son."
  },
  {
    id: 3,
    title: "The Dark Knight",
    year: 2008,
    rating: 9.0,
    poster: "https://image.tmdb.org/t/p/w200/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    about: "When the menace known as the Joker wreaks havoc on Gotham, Batman must accept one of the greatest psychological and physical tests."
  },
  {
    id: 4,
    title: "Pulp Fiction",
    year: 1994,
    rating: 8.9,
    poster: "https://image.tmdb.org/t/p/w200/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
    about: "The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption."
  },
  {
    id: 5,
    title: "Forrest Gump",
    year: 1994,
    rating: 8.8,
    poster: "https://image.tmdb.org/t/p/w200/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg",
    about: "The presidencies of Kennedy and Johnson, the Vietnam War, and other historical events unfold from the perspective of an Alabama man."
  },
  {
    id: 6,
    title: "Inception",
    year: 2010,
    rating: 8.8,
    poster: "https://image.tmdb.org/t/p/w200/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
    about: "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into someone's mind."
  },
  {
    id: 7,
    title: "The Matrix",
    year: 1999,
    rating: 8.7,
    poster: "https://image.tmdb.org/t/p/w200/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
    about: "A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers."
  },
  {
    id: 8,
    title: "Goodfellas",
    year: 1990,
    rating: 8.7,
    poster: "https://image.tmdb.org/t/p/w200/aKuFiU82s5ISJpGZp7YkIr3kCUd.jpg",
    about: "The story of Henry Hill and his life in the mob, covering his relationship with his wife Karen and his partners."
  },
  {
    id: 9,
    title: "Interstellar",
    year: 2014,
    rating: 8.6,
    poster: "https://image.tmdb.org/t/p/w200/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    about: "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival."
  },
  {
    id: 10,
    title: "The Lord of the Rings: The Return of the King",
    year: 2003,
    rating: 8.9,
    poster: "https://image.tmdb.org/t/p/w200/rCzpDGLbOoPwLjy3OAm5NUPOTrC.jpg",
    about: "Gandalf and the Fellowship must fight a great battle to decide the fate of Middle-earth."
  }
];

// Type for TMDB search results
interface TMDBSearchResult {
  id: number;
  title: string;
  poster_path: string | null;
  vote_average: number;
  overview: string;
  release_date: string;
}

// Type for movie details (used in modal)
interface MovieDetails {
  id: number;
  title: string;
  poster: string;
  overview: string;
  release_date: string;
  rating: number;
  year?: number;
}

// --- Personalized Recommendation Helpers ---
// Scoring model weights:
// Shared genre: +4 per matching genre
// Same release decade: +2
// Shared top actors: +3 per matching actor
// Same director: +4
// Shared keywords/concepts: +3 per matching keyword
// TMDB rating ≥ 7: +1
// TMDB rating ≥ 8: +2
async function tmdbSearchMovieIdByTitle(movieTitle: string): Promise<number | null> {
  const searchResponse = await fetch(
    `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(movieTitle)}&include_adult=false`
  );
  const searchData = await searchResponse.json();
  const firstResult = searchData?.results?.[0];
  return typeof firstResult?.id === "number" ? firstResult.id : null;
}

async function tmdbFetchMovieDetails(tmdbId: number) {
  // Fetch only what we might need later; these are cached per-id by the caller.
  const [movieRes, creditsRes, keywordsRes] = await Promise.all([
    fetch(`${TMDB_BASE_URL}/movie/${tmdbId}?api_key=${TMDB_API_KEY}`),
    fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/credits?api_key=${TMDB_API_KEY}`),
    fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/keywords?api_key=${TMDB_API_KEY}`),
  ]);

  const [movieData, creditsData, keywordsData] = await Promise.all([
    movieRes.json(),
    creditsRes.json(),
    keywordsRes.json(),
  ]);

  return { movieData, creditsData, keywordsData };
}

function extractTopActors(creditsData: any, limit = 5): number[] {
  const cast = Array.isArray(creditsData?.cast) ? creditsData.cast : [];
  // Prefer popularity order if present; otherwise keep API order.
  const sorted = [...cast].sort((a: any, b: any) => (b?.popularity ?? 0) - (a?.popularity ?? 0));
  return sorted.slice(0, limit).map((a: any) => a.id).filter((id: any) => typeof id === "number");
}

function extractDirector(creditsData: any): number | null {
  const crew = Array.isArray(creditsData?.crew) ? creditsData.crew : [];
  const director = crew.find((c: any) => c?.job === "Director");
  return typeof director?.id === "number" ? director.id : null;
}

function extractKeywordIds(keywordsData: any): number[] {
  const keywords = Array.isArray(keywordsData?.keywords) ? keywordsData.keywords : [];
  // Cap to keep scoring meaningful and fast.
  return keywords.slice(0, 20).map((k: any) => k.id).filter((id: any) => typeof id === "number");
}

function getReleaseDecade(releaseDate?: string): number | null {
  if (!releaseDate || typeof releaseDate !== "string") return null;
  const year = Number(releaseDate.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  return Math.floor(year / 10) * 10;
}

function extractGenreIds(movieData: any): number[] {
  const genres = Array.isArray(movieData?.genres) ? movieData.genres : [];
  return genres.map((g: any) => g.id).filter((id: any) => typeof id === "number");
}

type MovieComputedFeatures = {
  tmdbId: number;
  genreIds: number[];
  decade: number | null;
  topActorIds: number[];
  directorId: number | null;
  keywordIds: number[];
  voteAverage?: number;
  releaseDate?: string;
};

function computeFeaturesFromFetched(tmdbId: number, movieData: any, creditsData: any, keywordsData: any): MovieComputedFeatures {
  return {
    tmdbId,
    genreIds: extractGenreIds(movieData),
    decade: getReleaseDecade(movieData?.release_date),
    topActorIds: extractTopActors(creditsData, 5),
    directorId: extractDirector(creditsData),
    keywordIds: extractKeywordIds(keywordsData),
    voteAverage: typeof movieData?.vote_average === "number" ? movieData.vote_average : undefined,
    releaseDate: movieData?.release_date,
  };
}

function scoreCandidate(source: MovieComputedFeatures, candidate: MovieComputedFeatures): number {
  let score = 0;

  const sourceGenres = new Set(source.genreIds);
  const candidateGenres = new Set(candidate.genreIds);
  // Use Array.from(...) to avoid TS downlevel iteration issues for Set.
  for (const g of Array.from(candidateGenres)) {
    if (sourceGenres.has(g)) score += 4; // +4 per matching genre
  }


  if (source.decade !== null && candidate.decade !== null && source.decade === candidate.decade) {
    score += 2; // +2 same release decade
  }

  const sourceActors = new Set(source.topActorIds);
  for (const actorId of candidate.topActorIds) {
    if (sourceActors.has(actorId)) score += 3; // +3 per matching top actor
  }

  if (source.directorId !== null && candidate.directorId !== null && source.directorId === candidate.directorId) {
    score += 4; // +4 same director
  }

  const sourceKeywords = new Set(source.keywordIds);
  for (const kwId of candidate.keywordIds) {
    if (sourceKeywords.has(kwId)) score += 3; // +3 per matching keyword/concept
  }

  const rating = candidate.voteAverage;
  if (typeof rating === "number") {
    if (rating >= 8) score += 2;
    else if (rating >= 7) score += 1;
  }

  return score;
}

async function tmdbFetchRecommendationAndSimilar(tmdbId: number) {
  const [recRes, simRes] = await Promise.all([
    fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/recommendations?api_key=${TMDB_API_KEY}`),
    fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/similar?api_key=${TMDB_API_KEY}`),
  ]);

  const [recData, simData] = await Promise.all([recRes.json(), simRes.json()]);

  const recs = Array.isArray(recData?.results) ? recData.results : [];
  const sims = Array.isArray(simData?.results) ? simData.results : [];

  return {
    // Only first 10 from each endpoint as requested.
    recommendations: recs.slice(0, 10),
    similar: sims.slice(0, 10),
  };
}

function mapCandidateListToRecommendationMovies(list: any[]): RecommendationMovie[] {
  return list.map((m: any) => ({
    id: m.id,
    title: m.title,
    poster_path: m.poster_path ?? null,
    release_date: m.release_date ?? undefined,
    vote_average: typeof m.vote_average === "number" ? m.vote_average : undefined,
    overview: m.overview ?? undefined,
  }));
}

async function buildPersonalizedRecommendations(params: {
  highlyRatedItems: WatchlistItem[];
  watchlistTitles: Set<string>;
}): Promise<RecommendationMovie[]> {
  const { highlyRatedItems, watchlistTitles } = params;

  // 1) Only process the top 3 highest-rated movies (API usage reduction).
  const top3Sources = [...highlyRatedItems]
    .filter((m) => typeof m.user_rating === "number" && m.user_rating >= 8)
    .sort((a, b) => (b.user_rating ?? 0) - (a.user_rating ?? 0))
    .slice(0, 3);

  if (top3Sources.length === 0) return [];

  // Cache by TMDB id to avoid duplicate fetches.
  const fetchedFeaturesById = new Map<number, MovieComputedFeatures>();
  const tmdbIdByTitle = new Map<string, number>();

  async function getSourceTmdbId(sourceTitle: string): Promise<number | null> {
    if (tmdbIdByTitle.has(sourceTitle)) return tmdbIdByTitle.get(sourceTitle)!;
    const tmdbId = await tmdbSearchMovieIdByTitle(sourceTitle);
    if (tmdbId !== null) tmdbIdByTitle.set(sourceTitle, tmdbId);
    return tmdbId;
  }

  async function getFeatures(tmdbId: number): Promise<MovieComputedFeatures> {
    const cached = fetchedFeaturesById.get(tmdbId);
    if (cached) return cached;

    const { movieData, creditsData, keywordsData } = await tmdbFetchMovieDetails(tmdbId);
    const features = computeFeaturesFromFetched(tmdbId, movieData, creditsData, keywordsData);
    fetchedFeaturesById.set(tmdbId, features);
    return features;
  }

  // For each source movie:
  // - search to TMDB id
  // - fetch /movie/{id} and credits/keywords (for scoring features)
  // - fetch /recommendations + /similar lists (top 10 each)
  const sourceResults = await Promise.all(
    top3Sources.map(async (source) => {
      const tmdbId = await getSourceTmdbId(source.title);
      if (!tmdbId) return null;

      const [features, recAndSim] = await Promise.all([
        getFeatures(tmdbId),
        tmdbFetchRecommendationAndSimilar(tmdbId),
      ]);

      return {
        sourceFeatures: features,
        recommendationMovies: [...recAndSim.recommendations, ...recAndSim.similar],
      };
    })
  );

  const validSources = sourceResults.filter(Boolean) as Array<{
    sourceFeatures: MovieComputedFeatures;
    recommendationMovies: any[];
  }>;

  // Candidate aggregation:
  // - de-dupe by TMDB id
  // - accumulate score across all sources
  const aggregated = new Map<number, {
    candidateMovie: RecommendationMovie;
    totalScore: number;
  }>();

  // We fetch candidate details only when required to compute score.
  // Strategy: gather candidate TMDB ids first, then compute features for those ids lazily.
  const candidateIds = new Set<number>();
  const candidateMovieById = new Map<number, RecommendationMovie>();

  for (const src of validSources) {
    for (const m of src.recommendationMovies) {
      const candidateId = m?.id;
      if (typeof candidateId !== "number") continue;
      if (watchlistTitles.has(m?.title)) continue; // keep existing behavior (title-based watchlist exclusion)

      candidateIds.add(candidateId);
      if (!candidateMovieById.has(candidateId)) {
        candidateMovieById.set(
          candidateId,
          mapCandidateListToRecommendationMovies([m])[0]
        );
      }
    }
  }

  // Pre-compute features for candidates (required to compute score precisely).
  const candidateFeaturesById = new Map<number, MovieComputedFeatures>();
  await Promise.all(
    Array.from(candidateIds).map(async (candidateId) => {
      const features = await getFeatures(candidateId);
      candidateFeaturesById.set(candidateId, features);
    })
  );

  for (const src of validSources) {
    const sourceFeatures = src.sourceFeatures;
    for (const m of src.recommendationMovies) {
      const candidateId = m?.id;
      if (typeof candidateId !== "number") continue;
      if (!candidateFeaturesById.has(candidateId)) continue;

      const candidateMovie = candidateMovieById.get(candidateId);
      if (!candidateMovie) continue;

      const candidateFeatures = candidateFeaturesById.get(candidateId)!;
      const addScore = scoreCandidate(sourceFeatures, candidateFeatures);

      const existing = aggregated.get(candidateId);
      if (!existing) {
        aggregated.set(candidateId, { candidateMovie, totalScore: addScore });
      } else {
        aggregated.set(candidateId, { candidateMovie: existing.candidateMovie, totalScore: existing.totalScore + addScore });
      }
    }
  }

  const sorted = Array.from(aggregated.values())
    .sort((a, b) => b.totalScore - a.totalScore)
    .slice(0, 20)
    .map((x) => x.candidateMovie);

  return sorted;
}


export default function Home() {



  const { user, loading: authLoading, signOut } = useAuth();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [newItem, setNewItem] = useState("");
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [expandedMovie, setExpandedMovie] = useState<number | null>(null);
  const [editingNotes, setEditingNotes] = useState<number | null>(null);
  const [noteText, setNoteText] = useState("");
  const [userRating, setUserRating] = useState<number | null>(null);
  const [ratingItemId, setRatingItemId] = useState<number | null>(null);
  const [tempRating, setTempRating] = useState<number>(5);
// Personalized recommendations state
const [recommendations, setRecommendations] = useState<RecommendationMovie[]>([]);
const [recommendationsLoading, setRecommendationsLoading] = useState(false);
const [recommendationsError, setRecommendationsError] = useState("");
const [recommendationsInitialLoaded, setRecommendationsInitialLoaded] = useState(false);
  // Search functionality
  const [searchResults, setSearchResults] = useState<TMDBSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [expandedSearchMovie, setExpandedSearchMovie] = useState<number | null>(null);
  const [addingMovieId, setAddingMovieId] = useState<number | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  
  // Search History
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  
  // Modal state
  const [selectedMovie, setSelectedMovie] = useState<MovieDetails | null>(null);

  // Derived list for high-rated movies based on existing watchlist rating system
 const highlyRatedMovies = useMemo(
  () => items.filter((movie) => (movie.user_rating ?? 0) >= 8),
  [items]
);

const loadRecommendations = useCallback(async () => {
  try {
    if (!highlyRatedMovies || highlyRatedMovies.length === 0) {
      if (!loading) setRecommendations([]);
      setRecommendationsLoading(false);
      return;
    }

    setRecommendationsLoading(true);
    setRecommendationsError("");

    const watchlistTitles = new Set(items.map((i) => i.title));

    const ranked = await buildPersonalizedRecommendations({
      highlyRatedItems: highlyRatedMovies,
      watchlistTitles,
    });

    setRecommendations(ranked);
  } catch (error: any) {
    setRecommendationsError(error?.message ?? "Failed to load recommendations");
  } finally {
    setRecommendationsLoading(false);
  }
}, [highlyRatedMovies, items, loading]);

useEffect(() => {
  if (!user) return;
  if (loading) return;

  loadRecommendations();
}, [user, loading, loadRecommendations]);

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Trigger recommendation loading after watchlist items have been fetched.
  // This prevents recommendations disappearing on refresh due to loadRecommendations running
  // before Supabase has populated `items` with persisted ratings.
  useEffect(() => {
    if (!user) return;
    if (loading) return; // wait for fetchItems() to complete

    // When items/rating change (e.g., after refresh or after rating), recompute.
    // loadRecommendations itself avoids unnecessary API work when no highly-rated items exist.
    loadRecommendations();
  }, [user, loading, highlyRatedMovies, items, loadRecommendations]);



  // Load search history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("searchHistory");
    if (saved) {
      setSearchHistory(JSON.parse(saved));
    }
  }, []);

  // Save search to history
  const addToSearchHistory = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    
    let updated = [trimmed, ...searchHistory.filter((q) => q !== trimmed)].slice(0, 8);
    setSearchHistory(updated);
    localStorage.setItem("searchHistory", JSON.stringify(updated));
  }, [searchHistory]);


  // Clear search history
  function clearSearchHistory() {
    setSearchHistory([]);
    localStorage.removeItem("searchHistory");
  }

  // Fetch items when user is logged in
  useEffect(() => {
    if (user) {
      fetchItems();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  // Search movies from TMDB when user types
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (newItem.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(newItem.trim())}&include_adult=false`
        );
        const data = await response.json();
        if (data.results) {
          setSearchResults(data.results.slice(0, 8));

          addToSearchHistory(newItem);
        }
      } catch (error) {
        console.error("Search error:", error);
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [newItem, addToSearchHistory]);


  async function fetchItems() {
    try {
      const { data, error } = await supabase
        .from("watchlist")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching items:", error);
      } else {
        setItems(data || []);
      }
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  }

  // Add movie from search results
  async function addMovieFromSearch(movie: TMDBSearchResult) {
    if (!user) {
      setSuccessMessage("Please login to add movies! 🔐");
      setTimeout(() => setSuccessMessage(""), 3000);
      return;
    }

    // Use per-movie loading state.
    try {
      const { error } = await supabase.from("watchlist").insert({
        title: movie.title,
        user_id: user.id,
      });

      if (error) {
        console.error("Error adding item:", error);
        setSuccessMessage(`Error: ${error.message}`);
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setNewItem("");
        setSearchResults([]);
        setSuccessMessage("Movie added! ✅");
        setTimeout(() => setSuccessMessage(""), 3000);
        fetchItems();
      }
    } catch (error: any) {
      console.error("Error:", error);
      setSuccessMessage(`Error: ${error.message}`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } finally {
      // reset recommended add button loading state
      setAddingMovieId(null);
    }

  }



  // Add movie from recommended list
  async function addRecommendedMovie(movie: typeof recommendedMovies[0]) {

    // Show loading only for the clicked movie card.
    setAddingMovieId(movie.id);


    if (!user) {

      setSuccessMessage("Please login to add movies! 🔐");
      setTimeout(() => setSuccessMessage(""), 3000);
      return;
    }

    try {

      const { error } = await supabase.from("watchlist").insert({
        title: movie.title,
        user_id: user.id,
      });

      if (error) {
        console.error("Error adding item:", error);
        setSuccessMessage(`Error: ${error.message}`);
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setSuccessMessage(`${movie.title} added! ✅`);
        setTimeout(() => setSuccessMessage(""), 3000);
        fetchItems();
      }
    } catch (error: any) {
      console.error("Error:", error);
      setSuccessMessage(`Error: ${error.message}`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } finally {
      setAddingMovieId(null);
    }

  }

  // Add movie from modal
  async function addFromModal(movie: MovieDetails) {
    if (!user) {
      setSuccessMessage("Please login to add movies! 🔐");
      setTimeout(() => setSuccessMessage(""), 3000);
      return;
    }

    // Uses existing add button loading state.
    setAddingMovieId(null);
    // keep existing behavior and avoid non-existent loading setters
    try {
      const { error } = await supabase.from("watchlist").insert({
        title: movie.title,
        user_id: user.id,
      });

      if (error) {
        console.error("Error adding item:", error);
        setSuccessMessage(`Error: ${error.message}`);
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setSuccessMessage(`${movie.title} added! ✅`);
        setTimeout(() => setSuccessMessage(""), 3000);
        fetchItems();
      }
    } catch (error: any) {
      console.error("Error:", error);
      setSuccessMessage(`Error: ${error.message}`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } finally {
      setAddingMovieId(null);
    }

  }

  async function toggleWatched(id: number, currentStatus: boolean) {
    try {
      const { error } = await supabase
        .from("watchlist")
        .update({ watched: !currentStatus })
        .eq("id", id);

      if (error) {
        console.error("Error updating item:", error);
      } else {
        fetchItems();
      }
    } catch (error) {
      console.error("Error:", error);
    }
  }

  async function deleteItem(id: number) {
    try {
      const { error } = await supabase
        .from("watchlist")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Error deleting item:", error);
      } else {
        setSuccessMessage("Item deleted! 🗑️");
        setTimeout(() => setSuccessMessage(""), 3000);
        fetchItems();
      }
    } catch (error) {
      console.error("Error:", error);
    }
  }

  async function saveNotes(id: number) {
    try {
      const { error } = await supabase
        .from("watchlist")
        .update({ notes: noteText })
        .eq("id", id);

      if (error) {
        console.error("Error saving notes:", error);
      } else {
        setEditingNotes(null);
        setNoteText("");
        fetchItems();
      }
    } catch (error) {
      console.error("Error:", error);
    }
  }

  async function saveUserRating(id: number, rating: number) {
    try {
      console.log("Saving rating:", { id, rating });

      const { data, error } = await supabase
        .from("watchlist")
        .update({ user_rating: rating })
        .eq("id", id)
        .select();

      console.log("Update result:", data);
      console.log("Update error:", error);

      if (error) {
        console.error("Supabase update error:");
        console.log("message:", error.message);
        console.log("details:", (error as any).details);
        console.log("hint:", (error as any).hint);
        console.log("code:", (error as any).code);
        return;
      }
// Close rating modal first
setRatingItemId(null);

// Refresh watchlist items
await fetchItems();

// Reload recommendations once after rating is persisted
setTimeout(() => {
  loadRecommendations();
}, 300);
    } catch (error) {
      console.error("Error:", error);
    }
  }
  
  // Show loading while checking auth
  if (authLoading) {
    return (
      <main className="movie-bg min-h-screen flex items-center justify-center">
        <p className="text-white text-xl animate-pulse">Loading...</p>
      </main>
    );
  }

  // Show login prompt if not logged in
  if (!user) {
    return (
      <main className="movie-bg min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="gradient-text text-6xl font-bold mb-6 animate-fade-in-up">
            🎬 MyWatchlist
          </h1>
          <p className="text-gray-300 text-xl mb-8 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Track your favorite movies & shows
          </p>
          <div className="glass rounded-2xl p-8 inline-block animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
            <p className="text-gray-300 mb-6 text-lg">
              Please login to access your watchlist
            </p>
            <Link
              href="/auth"
              className="inline-block px-8 py-4 bg-gradient-to-r from-rose-500 to-orange-400 text-white font-bold rounded-full hover:scale-105 transition-transform"
            >
              Login / Sign Up →
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Show watchlist when logged in
  return (
    <main className="movie-bg min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header with menu */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="gradient-text text-5xl font-bold animate-fade-in-up">
            🎬 MyWatchlist
          </h1>
          
          {/* Three dots menu */}
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2 text-gray-400 hover:text-white transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="5" r="2"/>
                <circle cx="12" cy="12" r="2"/>
                <circle cx="12" cy="19" r="2"/>
              </svg>
            </button>
            
            {/* Dropdown menu */}
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-gray-900/95 backdrop-blur-lg rounded-xl border border-white/10 shadow-xl z-50 animate-fade-in-up">
                <div className="p-4 border-b border-white/10">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">Profile</p>
                  <p className="text-white text-sm truncate">{user?.email}</p>
                </div>
                <div className="p-4 border-b border-white/10">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">Stats</p>
                  <p className="text-white text-sm">
                    Total: <span className="text-rose-400 font-bold">{items.length}</span> | 
                    Watched: <span className="text-green-400 font-bold">{items.filter(i => i.watched).length}</span>
                  </p>
                </div>
                <Link 
                  href="/stats"
                  className="w-full px-4 py-3 text-left text-gray-300 hover:bg-white/10 hover:text-white transition-all flex items-center gap-3"
                >
                  <span>📊</span> Box Office Stats
                </Link>
                <button className="w-full px-4 py-3 text-left text-gray-300 hover:bg-white/10 hover:text-white transition-all flex items-center gap-3">
                  <span>⚙️</span> Settings
                </button>
                <button
                  onClick={signOut}
                  className="w-full px-4 py-3 text-left text-rose-400 hover:bg-rose-500/20 transition-all flex items-center gap-3 rounded-b-xl"
                >
                  <span>🚪</span> Logout
                </button>
              </div>
            )}
          </div>
        </div>
        
        {menuOpen && (
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
        )}

        <p className="text-gray-400 text-center mb-8 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          Search and track your favorite movies
        </p>

        {/* Search Bar */}
        <div className={`relative mb-6 animate-fade-in-up ${
    selectedMovie ? "z-0 pointer-events-none" : "z-[60]"
  }`}
 style={{ animationDelay: '0.4s' }}>
          <div className="flex gap-3 items-center">
            <div className="relative flex-1">
              <input
                type="text"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                placeholder="Search for any movie..."
                className="w-full px-5 py-3 pr-24 rounded-full bg-white/10 border border-white/20 text-white placeholder-gray-400 focus:outline-none focus:border-rose-400 transition-all"
                style={{ fontSize: '18px' }}
              />
              <button
                onClick={() => { setNewItem(""); setSearchResults([]); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                {newItem ? "✕" : "🔍"}
              </button>
            </div>
            {searching && (
              <div className="px-8 py-3 bg-white/10 rounded-full flex items-center">
                <span className="animate-spin text-white">⏳</span>
              </div>
            )}
          </div>

          {/* Search History Dropdown */}
          {!selectedMovie && searchFocused && !newItem && searchHistory.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-gray-900/95 backdrop-blur-lg rounded-xl border border-white/10 shadow-2xl z-[70]">
              <div className="flex justify-between items-center p-3 border-b border-white/10">
                <p className="text-gray-400 text-xs">Recent Searches</p>
                <button onMouseDown={(e) => {
  e.preventDefault();
  clearSearchHistory();
}} className="text-rose-400 text-xs hover:text-rose-300">Clear</button>
              </div>
              {searchHistory.map((query, index) => (
                <div
                  key={index}
                  className="p-3 hover:bg-white/10 cursor-pointer flex items-center gap-2"
                  onClick={() => { setNewItem(query); }}
                >
                  <span className="text-gray-400">🕒</span>
                  <span className="text-white text-sm">{query}</span>
                </div>
              ))}
            </div>
          )}

          {/* Search Results Dropdown - Always on top */}
          {!selectedMovie && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-gray-900/95 backdrop-blur-lg rounded-xl border border-white/10 shadow-2xl z-[80] max-h-96 overflow-y-auto">
              {searchResults.map((movie) => (
                <div
                  key={movie.id}
                  className="p-3 hover:bg-white/10 transition-all border-b border-white/5 last:border-0 cursor-pointer"
                  onClick={() => setSelectedMovie({
                    id: movie.id,
                    title: movie.title,
                    poster: movie.poster_path ? TMDB_IMAGE_BASE + movie.poster_path : "",
                    overview: movie.overview,
                    release_date: movie.release_date,
                    rating: movie.vote_average
                  })}
                >
                  <div className="flex items-start gap-3">
                    {movie.poster_path ? (
                      <img
                        src={TMDB_IMAGE_BASE + movie.poster_path}
                        alt={movie.title}
                        className="w-12 h-16 object-cover rounded shrink-0"
                      />
                    ) : (

                      <div className="w-12 h-16 bg-gray-700 rounded flex items-center justify-center shrink-0">
                        <span>🎬</span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium text-sm truncate">{movie.title}</p>
                      <p className="text-gray-400 text-xs">
                        {movie.release_date ? movie.release_date.split('-')[0] : 'N/A'} • 
                        ⭐ {movie.vote_average ? Math.round(movie.vote_average * 10) / 10 : 'N/A'}
                      </p>
                      
                      {/* Quick Add Button */}
                    <button
                      onClick={(e) => {
                          e.stopPropagation();
                          setAddingMovieId(movie.id);
                          addMovieFromSearch(movie);
                        }}
                        disabled={addingMovieId === movie.id}

                        className="mt-2 px-3 py-1 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                      >
                    {addingMovieId === movie.id ? "Adding..." : "+ Add to Watchlist"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {successMessage && (
          <p className="text-center text-green-400 mb-4 font-medium animate-bounce" style={{ fontSize: '18px' }}>
            {successMessage}
          </p>
        )}

        {/* Recommended Movies Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
            ⭐ Top 10 Recommended Movies
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {recommendedMovies.map((movie, index) => (
              <div 
                key={movie.id}
                className="glass rounded-xl overflow-hidden hover:scale-105 transition-transform cursor-pointer animate-fade-in-up"
                style={{ animationDelay: `${index * 0.1}s` }}
                onClick={() => setSelectedMovie({
                  id: movie.id,
                  title: movie.title,
                  poster: movie.poster,
                  overview: movie.about,
                  release_date: movie.year?.toString() || "",
                  rating: movie.rating,
                  year: movie.year
                })}
              >
                <div className="relative">
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    className="w-full h-48 object-cover"
                  />

                  <div className="absolute top-2 right-2 bg-yellow-500 text-black text-xs font-bold px-2 py-1 rounded-full">
                    ⭐ {movie.rating}
                  </div>
                </div>
                <div className="p-3">
                  <h3 className="text-white font-semibold text-sm truncate">{movie.title}</h3>
                  <p className="text-gray-400 text-xs">{movie.year}</p>
                  
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addRecommendedMovie(movie);
                    }}
                    disabled={addingMovieId === movie.id}
                    className="w-full mt-2 py-1.5 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                  >
                    {addingMovieId === movie.id ? "Adding..." : "+ Add to Watchlist"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ✨ Recommended For You */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
            ✨ Recommended For You
          </h2>
          <p className="text-gray-400 text-sm mb-4">
            Movies picked based on movies you&apos;ve rated highly.
          </p>

          {recommendationsLoading && (
            <p className="text-center text-gray-400 animate-pulse" style={{ fontSize: "18px" }}>
              Loading recommendations...
            </p>
          )} 

          {recommendationsError && !recommendationsLoading && (
            <p className="text-center text-rose-400 mb-4" style={{ fontSize: "18px" }}>
              Error loading recommendations
            </p>
          )}

          {!recommendationsLoading && !recommendationsError && highlyRatedMovies.length === 0 && (
            <div className="text-center py-6 glass rounded-xl">
              <p className="text-gray-300" style={{ fontSize: "18px" }}>
                Rate some movies 8/10 or higher to unlock personalized recommendations.
              </p>
            </div>
          )}

          {!recommendationsLoading && !recommendationsError && highlyRatedMovies.length > 0 && recommendations.length === 0 && (
            <div className="text-center py-6 glass rounded-xl">
              <p className="text-gray-300" style={{ fontSize: "18px" }}>
                No personalized recommendations available yet.
              </p>
            </div>
          )}

          {!recommendationsLoading && !recommendationsError && recommendations.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {recommendations.map((movie, index) => {
                const posterSrc = movie.poster_path ? TMDB_IMAGE_BASE + movie.poster_path : "";
                const releaseYear = movie.release_date ? movie.release_date.split("-")[0] : "N/A";

                return (
                  <div
                    key={movie.id}
                    className="glass rounded-xl overflow-hidden hover:scale-105 transition-transform cursor-pointer animate-fade-in-up"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    <div className="relative">
                      <img
                        src={posterSrc}
                        alt={movie.title}
                        className="w-full h-48 object-cover"
                      />

                      {typeof movie.vote_average === "number" && (
                        <div className="absolute top-2 right-2 bg-yellow-500 text-black text-xs font-bold px-2 py-1 rounded-full">
                          ⭐ {Math.round(movie.vote_average * 10) / 10}
                        </div>
                      )}
                    </div>

                    <div className="p-3">
                      <h3 className="text-white font-semibold text-sm truncate">{movie.title}</h3>
                      <p className="text-gray-400 text-xs">{releaseYear}</p>
                      <p className="text-gray-400 text-xs mt-2 line-clamp-2">
                        {movie.overview || "No description available."}
                      </p>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addRecommendedMovie(movie as any);
                        }}
                        disabled={addingMovieId === movie.id}

                        className="w-full mt-2 py-1.5 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                      >
                        {addingMovieId === movie.id ? "Adding..." : "+ Add to Watchlist"}

                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {loading && (

          <p className="text-center text-gray-400 animate-pulse" style={{ fontSize: '18px' }}>
            Loading your watchlist...
          </p>
        )}

        {/* My Watchlist with Cards */}
        {!loading && items.length > 0 && (
          <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
            📋 My Watchlist
          </h2>
        )}

        {!loading && items.length === 0 && (
          <div className="text-center py-12 animate-fade-in-up">
            <p className="text-6xl mb-4">🎬</p>
            <p className="text-gray-400" style={{ fontSize: '20px' }}>
              Your watchlist is empty!
            </p>
            <p className="text-gray-500 mt-2" style={{ fontSize: '16px' }}>
              Search for movies above to add them
            </p>
          </div>
        )}

        {/* Watchlist Items as Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item, index) => (
            <div
              key={item.id}
              className={`glass rounded-xl overflow-hidden hover-scale animate-fade-in-up ${item.watched ? 'opacity-75' : ''}`}
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="flex">
                {/* Poster */}
                <div className="w-28 shrink-0">
                  {item.poster ? (
                    <img
                      src={item.poster}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />

                  ) : (
                    <div className="w-full h-full bg-gray-700 flex items-center justify-center">
                      <span className="text-4xl">🎬</span>
                    </div>
                  )}
                </div>
                
                {/* Content */}
                <div className="p-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-white font-semibold text-sm truncate ${item.watched ? 'line-through text-gray-500' : ''}`}>
                        {item.title}
                      </h3>
                      {typeof item.user_rating === "number" && (
                        <p className="text-yellow-400 text-xs">⭐ {item.user_rating}/10</p>
                      )}
                    </div>
                    
                    {/* Watched Toggle */}
                    <button
                      onClick={() => toggleWatched(item.id, item.watched)}
                      className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${item.watched ? 'bg-green-500 border-green-500' : 'border-gray-500 hover:border-green-400'}`}
                    >
                      {item.watched && "✓"}
                    </button>
                  </div>
                  
                  {/* About */}
                  {item.about && (
                    <p className={`text-gray-400 text-xs mt-1 ${item.watched ? 'line-through' : ''} line-clamp-2`}>
                      {item.about}
                    </p>
                  )}
                  
                  {/* Notes Section */}
                  <div className="mt-2">
                    {editingNotes === item.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="Add your notes..."
                          className="w-full px-2 py-1 text-xs bg-white/10 border border-white/20 rounded text-white placeholder-gray-500 resize-none"
                          rows={2}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveNotes(item.id)}
                            className="px-2 py-1 bg-green-500/80 text-white text-xs rounded hover:bg-green-500"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => { setEditingNotes(null); setNoteText(""); }}
                            className="px-2 py-1 bg-gray-500/80 text-white text-xs rounded hover:bg-gray-500"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingNotes(item.id); setNoteText(item.notes || ""); }}
                        className="text-blue-400 text-xs hover:text-blue-300 flex items-center gap-1"
                      >
                        📝 {item.notes ? 'Edit Notes' : 'Add Notes'}
                      </button>
                    )}
                  </div>
                  
                  {/* Show Notes if exists */}
                  {item.notes && editingNotes !== item.id && (
                    <p className="text-gray-300 text-xs mt-1 italic bg-white/5 p-1 rounded">
                      📝 {item.notes}
                    </p>
                  )}
                  
                  {/* User Rating Stars - Watchlist rating (modal) */}
                  <div className="mt-2">
                    {ratingItemId === item.id ? (
                      <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center">
                        <div className="glass rounded-2xl p-6 w-full max-w-md">

                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                              <p className="text-white text-sm font-semibold">
                                Rate &quot;{item.title}&quot;
                              </p>
                              <p className="text-gray-400 text-xs mt-1">⭐ {tempRating}/10</p>
                            </div>
                            <button
                              onClick={() => {
                                setRatingItemId(null);
                              }}
                              className="text-gray-300 hover:text-white"
                              aria-label="Close"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 mb-2">
                            <button
                              onClick={() => setTempRating((prev) => Math.max(0.5, Math.round((prev - 0.5) * 2) / 2))}
                              className="px-2 py-1 bg-white/10 hover:bg-white/20 text-white text-xs rounded"
                            >
                              -
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setTempRating((prev) => Math.min(10, Math.round((prev + 0.5) * 2) / 2))}
                                className="px-2 py-1 bg-white/10 hover:bg-white/20 text-white text-xs rounded"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-wrap">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => {
                              const active = star <= tempRating;
                              return (
                                <button
                                  key={star}
                                  onClick={() => setTempRating(star)}
                                  className="text-lg hover:scale-125 transition-transform"
                                >
                                  {active ? '⭐' : '☆'}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex gap-2 mt-3">
                            <button
                              onClick={() => {
                                saveUserRating(item.id, tempRating);
                              }}
                    disabled={addingMovieId === item.id}
                    className="flex-1 px-2 py-1 bg-rose-500/80 hover:bg-rose-500 text-white text-xs font-medium rounded-lg transition-all disabled:bg-rose-500/50"
                  >
                              Save
                            </button>
                            <button
                              onClick={() => {
                                setRatingItemId(null);
                              }}
                              className="flex-1 px-2 py-1 bg-gray-500/80 hover:bg-gray-500 text-white text-xs font-medium rounded-lg transition-all"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setRatingItemId(item.id);
                          setTempRating(typeof item.user_rating === 'number' ? item.user_rating : 5);
                        }}
                        className="text-yellow-400 text-xs hover:text-yellow-300 flex items-center gap-1"
                      >
                        {typeof item.user_rating === 'number' ? (
                          <>
                            ⭐ Your rating: {item.user_rating}/10
                            <span className="text-blue-300"> · ✏️ Update rating</span>
                          </>
                        ) : (
                          <>⭐ Rate this movie</>
                        )}
                      </button>
                    )}
                  </div>
                  
                  {/* Delete Button */}
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="text-rose-400 text-xs hover:text-rose-300 mt-2"
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Stats footer */}
        {!loading && items.length > 0 && (
          <div className="mt-8 text-center glass p-4 rounded-xl animate-fade-in-up">
            <p className="text-lg text-gray-300">
              📊 You have <span className="text-white font-bold">{items.length}</span> movies
              <span className="text-green-400 ml-2">
                ({items.filter(i => i.watched).length} watched)
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Movie Details Modal */}
      {selectedMovie && (
        <div 
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedMovie(null)}
        >
          <div 
            className="bg-gray-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Poster */}
            <div className="relative">
              {selectedMovie.poster ? (
                <img
                  src={selectedMovie.poster.replace("/w200/", "/original/")}
                  alt={selectedMovie.title}
                  className="w-full h-80 object-cover"
                />

              ) : (
                <div className="w-full h-80 bg-gray-800 flex items-center justify-center">
                  <span className="text-6xl">🎬</span>
                </div>
              )}
              <button
                onClick={() => setSelectedMovie(null)}
                className="absolute top-4 right-4 w-10 h-10 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white text-xl"
              >
                ✕
              </button>
            </div>
            
            {/* Content */}
            <div className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-4">
                <h2 className="text-2xl font-bold text-white">{selectedMovie.title}</h2>
                <span className="bg-yellow-500 text-black text-sm font-bold px-3 py-1 rounded-full">
                  ⭐ {selectedMovie.rating}
                </span>
              </div>
              
              <div className="flex items-center gap-4 text-gray-400 mb-4">
                <span>📅 {selectedMovie.release_date || selectedMovie.year || 'N/A'}</span>
              </div>
              
              <p className="text-gray-300 leading-relaxed">
                {selectedMovie.overview || 'No description available.'}
              </p>
              
              <button
                onClick={() => {
                  if (selectedMovie) {
                    addFromModal(selectedMovie);
                    setSelectedMovie(null);
                  }
                }}
                disabled={addingMovieId === selectedMovie.id}
                className="w-full mt-6 py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-500/50 text-white font-bold rounded-lg"
              >
                {addingMovieId === selectedMovie.id ? "Adding..." : "+ Add to Watchlist"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
