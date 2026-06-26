"use client";

import { createPortal } from "react-dom";
import { useState, useEffect, useRef } from "react";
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

async function fetchSimilarMovies(movieTitle: string): Promise<RecommendationMovie[]> {
  // 1) Search TMDB for the movie title
  const searchResponse = await fetch(
    `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(movieTitle)}&include_adult=false`
  );
  const searchData = await searchResponse.json();

  // 2) Take the first result
  const firstResult = searchData?.results?.[0];
  if (!firstResult?.id) return [];

  const tmdbId = firstResult.id;

  // 3) Fetch /movie/{id}/similar
  const similarResponse = await fetch(
    `${TMDB_BASE_URL}/movie/${tmdbId}/similar?api_key=${TMDB_API_KEY}`
  );
  const similarData = await similarResponse.json();

  // 4) Map results into RecommendationMovie objects
  return (similarData?.results ?? []).map((m: any) => ({
    id: m.id,
    title: m.title,
    poster_path: m.poster_path ?? null,
    release_date: m.release_date ?? undefined,
    vote_average: m.vote_average ?? undefined,
    overview: m.overview ?? undefined,
  }));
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

  // Personalized recommendations state
  const [recommendations, setRecommendations] = useState<RecommendationMovie[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState("");
  
  // Search functionality
  const [searchResults, setSearchResults] = useState<TMDBSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [expandedSearchMovie, setExpandedSearchMovie] = useState<number | null>(null);
  const [addingMovie, setAddingMovie] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  
  // Search History
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  
  // Modal state
  const [selectedMovie, setSelectedMovie] = useState<MovieDetails | null>(null);

  // Derived list for high-rated movies based on existing watchlist rating system
  const highlyRatedMovies = items.filter((movie) => (movie.user_rating ?? 0) >= 8);

  async function loadRecommendations() {
    try {
      if (!highlyRatedMovies || highlyRatedMovies.length === 0) {
        setRecommendations([]);
        return;
      }

      setRecommendationsLoading(true);
      setRecommendationsError("");

      const watchlistTitles = new Set(items.map((i) => i.title));

      // Fetch similar movies for each highly rated movie title
      const recommendationArrays = await Promise.all(
        highlyRatedMovies.map((movie) => fetchSimilarMovies(movie.title))
      );

      const combined = recommendationArrays.flat();

      // Remove duplicates by TMDB movie id
      const uniqueById = new Map<number, RecommendationMovie>();
      for (const rec of combined) {
        if (!uniqueById.has(rec.id)) {
          uniqueById.set(rec.id, rec);
        }
      }

      // Exclude movies already in watchlist by comparing title
      const filtered = Array.from(uniqueById.values()).filter(
        (rec) => !watchlistTitles.has(rec.title)
      );

      // Limit to 20 max
      setRecommendations(filtered.slice(0, 20));
    } catch (error: any) {
      setRecommendations([]);
      setRecommendationsError(error?.message ?? "Failed to load recommendations");
    } finally {
      setRecommendationsLoading(false);
    }
  }

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Trigger recommendation loading based on current user's watchlist and ratings
  useEffect(() => {
    if (!user) return;
    loadRecommendations();
  }, [items, user]);


  // Load search history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("searchHistory");
    if (saved) {
      setSearchHistory(JSON.parse(saved));
    }
  }, []);

  // Save search to history
  function addToSearchHistory(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    
    let updated = [trimmed, ...searchHistory.filter(q => q !== trimmed)].slice(0, 8);
    setSearchHistory(updated);
    localStorage.setItem("searchHistory", JSON.stringify(updated));
  }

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
  }, [newItem]);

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

    setAddingMovie(true);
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
      setAddingMovie(false);
    }
  }

  // Add movie from recommended list
  async function addRecommendedMovie(movie: typeof recommendedMovies[0]) {

    if (!user) {
      setSuccessMessage("Please login to add movies! 🔐");
      setTimeout(() => setSuccessMessage(""), 3000);
      return;
    }

    setAddingMovie(true);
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
      setAddingMovie(false);
    }
  }

  // Add movie from modal
  async function addFromModal(movie: MovieDetails) {
    if (!user) {
      setSuccessMessage("Please login to add movies! 🔐");
      setTimeout(() => setSuccessMessage(""), 3000);
      return;
    }

    setAddingMovie(true);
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
      setAddingMovie(false);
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
      console.log("details:", error.details);
      console.log("hint:", error.hint);
      console.log("code:", error.code);
    } else {
      setRatingItemId(null);
      fetchItems();
    }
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
                          addMovieFromSearch(movie);
                        }}
                        disabled={addingMovie}
                        className="mt-2 px-3 py-1 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                      >
                        {addingMovie ? "Adding..." : "+ Add to Watchlist"}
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
                    disabled={addingMovie}
                    className="w-full mt-2 py-1.5 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                  >
                    {addingMovie ? "Adding..." : "+ Add to Watchlist"}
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
                        disabled={addingMovie}

                        className="w-full mt-2 py-1.5 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/50 text-white text-xs font-medium rounded-lg transition-all"
                      >
                        {addingMovie ? "Adding..." : "+ Add to Watchlist"}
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
                      {item.rating && (
                        <p className="text-yellow-400 text-xs">⭐ {item.rating}/10</p>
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
                  
                  {/* User Rating Stars - Show for all watchlist items */}
                  <div className="mt-2">
                      {ratingItemId === item.id ? (
                        <div className="flex items-center gap-1 flex-wrap"> 

                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
                            <button
                              key={star}
                              onClick={() => {
                                setUserRating(star);
                                saveUserRating(item.id, star);
                              }}
                              className="text-lg hover:scale-125 transition-transform"
                            >
                              {star <= (userRating ?? item.user_rating ?? 0) ? '⭐' : '☆'}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <button
                          onClick={() => { setRatingItemId(item.id); setUserRating(item.user_rating ?? 0); }}
                          className="text-yellow-400 text-xs hover:text-yellow-300 flex items-center gap-1"
                        >
                          {item.user_rating ? `⭐ ${item.user_rating}/10` : '⭐ Rate this movie'}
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
                disabled={addingMovie}
                className="w-full mt-6 py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-500/50 text-white font-bold rounded-lg"
              >
                {addingMovie ? "Adding..." : "+ Add to Watchlist"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
