import { useEffect, useState } from "react";
import "./App.css";
import { generateRandomString, generateCodeChallenge } from "./spotifyAuth";

const CLIENT_ID = "d0c611642ff74cd7bad7fce1b60a64ec";
const REDIRECT_URI = "http://127.0.0.1:5173/callback";
const SCOPES = [
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
].join(" ");

function App() {
  const [token, setToken] = useState(null);
  const [track, setTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Handle code from Spotify redirect
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    const storedVerifier = localStorage.getItem("code_verifier");

    if (code && storedVerifier && !token) {
      const body = new URLSearchParams({
        client_id: CLIENT_ID,
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: storedVerifier,
      });

      fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      })
        .then((res) => res.json())
        .then((data) => {
          setToken(data.access_token);
          localStorage.removeItem("code_verifier");
          window.history.replaceState({}, null, "/"); // clean URL
        })
        .catch(console.error);
    }
  }, [token]);

  // Login function
  const login = async () => {
    const verifier = generateRandomString(128);
    const challenge = await generateCodeChallenge(verifier);
    localStorage.setItem("code_verifier", verifier);

    const url = new URL("https://accounts.spotify.com/authorize");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", CLIENT_ID);
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("redirect_uri", REDIRECT_URI);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("code_challenge", challenge);

    window.location.href = url.toString();
  };

  // Fetch currently playing track
  useEffect(() => {
    if (!token) return;

    const fetchTrack = async () => {
      try {
        const res = await fetch(
          "https://api.spotify.com/v1/me/player/currently-playing",
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.status === 204) {
          setTrack(null);
          setIsPlaying(false);
          return;
        }
        const data = await res.json();
        setTrack(data.item);
        setIsPlaying(data.is_playing);
      } catch (err) {
        console.error(err);
      }
    };

    fetchTrack();
    const interval = setInterval(fetchTrack, 5000);
    return () => clearInterval(interval);
  }, [token]);

  // Play/pause toggle
  const togglePlay = async () => {
    if (!token) return;
    const url = `https://api.spotify.com/v1/me/player/${
      isPlaying ? "pause" : "play"
    }`;
    await fetch(url, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
    });
    setIsPlaying(!isPlaying);
  };

  // Render
  if (!token) {
    return (
      <div className='login'>
        <h1>Spotify Remote</h1>
        <button onClick={login}>Login with Spotify</button>
      </div>
    );
  }

  return (
    <div className='player'>
      <h1>Spotify Remote</h1>
      {track ? (
        <div className='track'>
          <img src={track.album.images[0].url} alt='album' width={200} />
          <p>{track.name}</p>
          <p>{track.artists.map((a) => a.name).join(", ")}</p>
          <button onClick={togglePlay}>{isPlaying ? "Pause" : "Play"}</button>
        </div>
      ) : (
        <p>No track playing</p>
      )}
    </div>
  );
}

export default App;
