# MyWatchlist 

MyWatchlist is a modern web application that allows users to track, organize, rate, and analyze their favorite movies. Built with React, Next.js, Tailwind CSS, and Supabase, the app offers a personalized watchlist experience with search, notes, ratings, and movie stats.

---

## Features

1. **User Authentication**
   - Login / Sign-up using Supabase authentication.
   - Only logged-in users can manage watchlist items.

2. **Watchlist Management**
   - Add movies to your watchlist from search results, Top 10 recommendations, or movie details modal.
   - Delete movies from watchlist.
   - Mark movies as watched / unwatched.

3. **Movie Ratings**
   - Rate watched movies (1–10).
   - Ratings saved to your account in Supabase.
   - Rating displayed on watchlist card.

4. **Notes**
   - Add personal notes to each movie.
   - Edit or delete notes anytime.
   - Notes visible directly in watchlist cards.

5. **Search Functionality**
   - Search for movies via TMDB API.
   - Display top 8 results for each search.
   - Search history saved locally (up to 8 recent searches).
   - Option to clear search history.

6. **Recommended Movies**
   - Built-in Top 10 recommended movies.
   - Full details including poster, year, rating, and description.
   - Quick add to watchlist from recommendations.

7. **Movie Details Modal**
   - View movie poster, overview, release date, and rating.
   - Add movie directly to watchlist from modal.
   - Works for both search results and recommended movies.

8. **Stats & Analytics**
   - Total movies added and watched count.
   - Highest Grossing Movie tracked from your watchlist.
   - Shows which movie earned the most among your watched movies.

9. **Responsive UI**
   - Tailwind CSS for responsive design.
   - Smooth animations for search results, modals, and watchlist cards.
   - Dark-themed movie-centric UI.

10. **Extras**
    - Loading states and success messages.
    - Search input with clear button.
    - Menu with profile info and logout button.

---

## Tech Stack

- **Frontend:** React, Next.js, Tailwind CSS
- **Backend / Database:** Supabase
- **API:** The Movie Database (TMDB)
- **Hosting:** Vercel / Local development

---

## Project Structure

/app
  └─ page.tsx       # Main watchlist and search functionality
/lib
  └─ supabase.ts    # Supabase client setup
/context
  └─ AuthContext.tsx # Authentication context
/types
  └─ index.ts       # Watchlist item and movie types

---

## Getting Started

1. Clone the repository:
git clone <https://github.com/shresp34/mywatchlist.git>
cd mywatchlist

2. Install dependencies:
   install npm


3. Configure Supabase:
- Create a project on Supabase.
- Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env.local`.
- Set up `watchlist` table with columns:
  - `id` (int, primary key)
  - `user_id` (uuid)
  - `title` (text)
  - `watched` (boolean, default false)
  - `notes` (text, nullable)
  - `poster` (text, nullable)
  - `rating` (int, nullable)
  - `gross` (bigint, nullable)
  - `created_at` (timestamp, default now())

4. Run locally:
   npm run dev

5. Open in browser:
http://localhost:3000

## Future Improvements

- Star rating system instead of numeric buttons.
- Sort / filter watchlist by rating, watched status, gross earnings, or recently added.
- Integration with trailers / external movie links.
- User profiles and friend lists.
- Dark / light theme toggle.

This project is open-source and free to use under the MIT License.

-------------------------------------------------------------------------------------------------

## License

This project is open-source and free to use under the MIT License.
