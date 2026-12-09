import { useEffect, useState } from 'preact/hooks';
import { route, user, profile, setProfile, navigate, toast, offlineMode } from '../state/store';
import { watchAuth, logOut } from '../firebase/auth';
import { loadProfile, localStore } from '../firebase/profile';
import { firebaseConfigured, friendlyError } from '../firebase/app';
import { Background } from './Background';
import { Toasts } from './Chrome';
import { Title } from './screens/Title';
import { Auth } from './screens/Auth';
import { Onboard } from './screens/Onboard';
import { Home } from './screens/Home';
import { Campaign } from './screens/Campaign';
import { Practice } from './screens/Practice';
import { Arena } from './screens/Arena';
import { Collection } from './screens/Collection';
import { Decks } from './screens/Decks';
import { Packs } from './screens/Packs';
import { ProfileScreen } from './screens/Profile';
import { SettingsScreen } from './screens/Settings';
import { Online } from './screens/Online';
import { About } from './screens/About';
import { Match } from './match/Match';
import { audio } from '../audio/synth';

export function App() {
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadFor = async (uid: string) => {
    setLoadingProfile(true); setLoadError(null);
    try {
      const p = await loadProfile(uid);
      setProfile(p); offlineMode.value = false;
    } catch (e) {
      const cached = localStore.load(uid);
      if (cached) { setProfile(cached); offlineMode.value = true; toast('Could not reach Firestore; using your last saved progress.', 'error'); }
      else setLoadError(friendlyError(e)); // do not fall through to Onboard: that would try to create a profile over an existing one
    } finally { setLoadingProfile(false); }
  };
  useEffect(() => {
    if (!firebaseConfigured()) { user.value = null; return; }
    return watchAuth(async (u) => {
      user.value = u;
      if (!u) { setProfile(null); setLoadError(null); return; }
      await loadFor(u.uid);
    });
  }, []);
  useEffect(() => { const start = () => { audio.init(); if (route.value.name !== 'match') audio.playMusic('menu'); }; addEventListener('pointerdown', start, { once: true }); addEventListener('keydown', start, { once: true }); }, []);

  const r = route.value; const u = user.value; const p = profile.value;
  if (u === undefined) return <div class="loading-screen"><Background /><div class="spinner" /><span>Lighting the lanterns…</span></div>;
  if (r.name === 'match') return <Match key={`${r.mode}-${r.botId ?? r.matchId ?? ''}-${r.prize ?? ''}`} />;
  // the campaign and practice are open to guests (starter deck; campaign progress is kept on this device, no rewards)
  const needsAuth = !['title', 'auth', 'about'].includes(r.name) && !((r.name === 'campaign' || r.name === 'practice') && !u);
  let screen: preact.JSX.Element;
  if (needsAuth && !u) screen = <Auth />;
  else if (needsAuth && u && !p) {
    screen = loadingProfile ? <div class="loading-screen"><div class="spinner" /><span>Reading the ledgers…</span></div>
      : loadError ? (
        <main class="screen narrow"><div class="panel" style="margin-top: 8vh">
          <h2 class="mb">Could not load your profile</h2>
          <p class="error" role="alert">{loadError}</p>
          <div class="btn-row"><button class="btn primary" onClick={() => loadFor(u.uid)}>Try again</button><button class="btn" onClick={() => { logOut().then(() => navigate({ name: 'title' })); }}>Sign out</button></div>
        </div></main>
      ) : <Onboard />;
  }
  else switch (r.name) {
    case 'title': screen = <Title />; break;
    case 'auth': screen = <Auth />; break;
    case 'onboard': screen = p ? <Home /> : <Onboard />; break;
    case 'home': screen = <Home />; break;
    case 'campaign': screen = <Campaign />; break;
    case 'practice': screen = <Practice />; break;
    case 'arena': screen = <Arena />; break;
    case 'collection': screen = <Collection />; break;
    case 'decks': screen = <Decks />; break;
    case 'packs': screen = <Packs />; break;
    case 'profile': screen = <ProfileScreen />; break;
    case 'settings': screen = <SettingsScreen />; break;
    case 'online': screen = <Online />; break;
    case 'about': screen = <About />; break;
    default: screen = <Title />;
  }
  const mood = p?.alignment === 'umbral' ? 'umbral' : p?.alignment === 'dawn' ? 'dawn' : 'menu';
  return <><Background mood={mood} /><Toasts />{screen}<span class="version" aria-hidden="true">Vesperfall · v{__APP_VERSION__}</span></>;
}
