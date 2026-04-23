import { CatLogo } from "./CatLogo";

export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-mark">
        <CatLogo className="loading-logo" />
        <h1>ProjectChat</h1>
        <p>Friends first. Moderation built in.</p>
      </div>
    </div>
  );
}
