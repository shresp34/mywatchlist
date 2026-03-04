"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";

interface Movie {
  id: number;
  title: string;
  poster: string;
  box_office: string;
  release_date: string;
  overview: string;
  rating: number;
}

// Using same working posters from recommended movies
const topGrossingMovies: Movie[] = [
  { id: 1, title: "Avatar: The Way of Water", poster: "https://image.tmdb.org/t/p/w200/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg", box_office: "$2.3B", release_date: "2022-12-16", overview: "Jake Sully lives with his newfound family on Pandora. When a familiar threat returns, he must protect his family and Pandora.", rating: 7.5 },
  { id: 2, title: "Avengers: Endgame", poster: "https://image.tmdb.org/t/p/w200/qJ2tW6WMUDux911r6m7haRef0WH.jpg", box_office: "$2.8B", release_date: "2019-04-26", overview: "After Infinity War, the Avengers assemble once more to reverse Thanos' actions and restore balance.", rating: 8.4 },
  { id: 3, title: "Star Wars: The Force Awakens", poster: "https://image.tmdb.org/t/p/w200/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg", box_office: "$2.1B", release_date: "2015-12-18", overview: "Rey and Finn join Han Solo and Chewbacca to face a new threat to the galaxy.", rating: 7.8 },
  { id: 4, title: "Avengers: Infinity War", poster: "https://image.tmdb.org/t/p/w200/7WsyChQLEftFiDOVTGkv3hFpyyt.jpg", box_office: "$2.0B", release_date: "2018-04-27", overview: "The Avengers face their greatest threat yet - Thanos, who seeks the Infinity Stones.", rating: 8.4 },
  { id: 5, title: "Spider-Man: No Way Home", poster: "https://image.tmdb.org/t/p/w200/1g0dhYtq4irTY1GPXvft6k4a5ku.jpg", box_office: "$1.9B", release_date: "2021-12-17", overview: "Spider-Man's identity is revealed. He asks Doctor Strange for help, but dangerous foes from other worlds appear.", rating: 8.2 },
  { id: 6, title: "Inside Out 2", poster: "https://image.tmdb.org/t/p/w200/hKegSKIDep2ewJWPUQD7u0KqFIp.jpg", box_office: "$1.7B", release_date: "2024-06-14", overview: "Riley's mind undergoes changes as new emotions arrive during her teenage years.", rating: 7.6 },
  { id: 7, title: "The Batman", poster: "https://image.tmdb.org/t/p/w200/74xTEgt7R36Fvber9r3jtvyqZaC.jpg", box_office: "$1.7B", release_date: "2022-03-04", overview: "Batman investigates corruption in Gotham while facing a serial killer called the Riddler.", rating: 7.8 },
  { id: 8, title: "Top Gun: Maverick", poster: "https://image.tmdb.org/t/p/w200/62HCnUTziyWcpDaBO2i1DG35MPv.jpg", box_office: "$1.5B", release_date: "2022-05-27", overview: "After 30 years, Maverick must confront his past while training a new generation of pilots.", rating: 8.2 },
  { id: 9, title: "Jurassic World", poster: "https://image.tmdb.org/t/p/w200/6FfCtAuVAW8XJjZ7eWeLibRLWTw.jpg", box_office: "$1.7B", release_date: "2015-06-12", overview: "A new dinosaur theme park opens, but the genetically modified Indominus rex escapes.", rating: 6.9 },
  { id: 10, title: "The Lion King", poster: "https://image.tmdb.org/t/p/w200/2CAL2433ZeIihfX1Hb2139CX0pW.jpg", box_office: "$1.7B", release_date: "2019-07-19", overview: "After his father's death, a young lion prince learns about responsibility and bravery.", rating: 6.8 },
];

// Skeleton component
function SkeletonCard() {
  return (
    <div className="glass rounded-xl p-4 flex items-center gap-4">
      <div className="w-8 h-8 bg-gray-700 rounded animate-pulse" />
      <div className="w-14 h-20 bg-gray-700 rounded animate-pulse shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-5 bg-gray-700 rounded w-3/4 animate-pulse" />
        <div className="h-4 bg-gray-700 rounded w-1/4 animate-pulse" />
      </div>
      <div className="w-16 h-6 bg-gray-700 rounded animate-pulse" />
    </div>
  );
}

export default function Stats() {
  const { user } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);

  useEffect(() => {
    setTimeout(() => {
      setMovies(topGrossingMovies);
      setLoading(false);
    }, 1500);
  }, []);

  async function addToWatchlist(movie: Movie) {
    if (!user) {
      setSuccessMsg("Please login first! 🔐");
      setTimeout(() => setSuccessMsg(""), 3000);
      return;
    }

    setAddingId(movie.id);
    const { error } = await supabase.from("watchlist").insert({
      title: movie.title,
      user_id: user.id,
    });

    if (error) {
      setSuccessMsg("Error: " + error.message);
    } else {
      setSuccessMsg(movie.title + " added! ✅");
    }
    setTimeout(() => setSuccessMsg(""), 3000);
    setAddingId(null);
  }

  return (
    <main className="movie-bg min-h-screen p-8">
      {/* Back Button in Corner */}
      <Link
        href="/"
        className="fixed top-6 left-6 px-4 py-2 bg-gray-800/80 hover:bg-gray-700 text-white rounded-full flex items-center gap-2 transition-colors z-10"
      >
        ← Back
      </Link>

      <div className="max-w-4xl mx-auto">
        <h1 className="gradient-text text-5xl font-bold text-center mb-4">
          📊 Box Office Stats
        </h1>
        <p className="text-gray-400 text-center mb-8">
          Highest Grossing Movies of Last Decade (2015-2024)
        </p>

        {successMsg && (
          <p className="text-center text-green-400 mb-4 font-medium">{successMsg}</p>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {movies.map((movie, index) => (
              <div
                key={movie.id}
                className="glass rounded-xl p-4 flex items-center gap-4 hover:scale-[1.02] transition-transform cursor-pointer"
                onClick={() => setSelectedMovie(movie)}
              >
                <div className="text-3xl font-bold text-rose-400 w-8">
                  #{index + 1}
                </div>
                
                <div className="w-14 h-20 rounded-lg overflow-hidden bg-gray-700 shrink-0">
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                
                <div className="flex-1">
                  <h3 className="text-white font-semibold">{movie.title}</h3>
                  <p className="text-gray-400 text-sm">{movie.release_date}</p>
                </div>
                
                <div className="text-right mr-2">
                  <p className="text-green-400 font-bold">{movie.box_office}</p>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addToWatchlist(movie);
                  }}
                  disabled={addingId === movie.id}
                  className="px-3 py-1 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-500/50 text-white text-sm rounded-lg shrink-0"
                >
                  {addingId === movie.id ? "Adding..." : "+ Add"}
                </button>
              </div>
            ))}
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
              <img
                src={selectedMovie.poster.replace("/w200/", "/original/")}
                alt={selectedMovie.title}
                className="w-full h-80 object-cover"
              />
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
                <span>📅 {selectedMovie.release_date}</span>
                <span>💰 {selectedMovie.box_office}</span>
              </div>
              
              <p className="text-gray-300 leading-relaxed">
                {selectedMovie.overview}
              </p>
              
              <button
                onClick={() => {
                  addToWatchlist(selectedMovie);
                  setSelectedMovie(null);
                }}
                disabled={addingId === selectedMovie.id}
                className="w-full mt-6 py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-500/50 text-white font-bold rounded-lg"
              >
                {addingId === selectedMovie.id ? "Adding..." : "+ Add to Watchlist"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
