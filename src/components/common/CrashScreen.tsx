import { Component, type ReactNode } from 'react';
import { useStore } from '../../store';

/** Panelde beklenmeyen bir hata olursa boş ekran yerine ne yapılacağını söyler. Oturum mağazada durur, sayfa kapanırken yine kaydedilir. */
export class CrashScreen extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError = (error: Error) => ({ error });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="crash">
        <h1>Panel beklenmedik şekilde durdu.</h1>
        <p>Oturumun kendiliğinden kaydedilir. Paneli yenile, sonra listeden kaldığın yerden devam et.</p>
        <code>{error.message}</code>
        <div>
          <button onClick={() => location.reload()}>Paneli yenile</button>
          {useStore.getState().user && <a href="/hesap#destek">Sorunu bildir</a>}
        </div>
      </main>
    );
  }
}
