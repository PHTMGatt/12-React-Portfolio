import { useCallback, useEffect, useRef, useState } from 'react';
import { Dices } from '../Icon/icons';
import { fetchOneApiQuote } from '../../utils/oneApiQuote';
import './QuoteAnimations.css';

// A small Middle-earth easter egg. Every quote comes from The One API; none are
// stored in the site. The first one loads as the footer comes near the screen,
// so visitors who never scroll that far make no request. If a request fails, the
// footer says so and offers another try. A build without a key
// (VITE_ONE_API_KEY) cannot load any quotes, so it leaves this out.
const apiKey = import.meta.env.VITE_ONE_API_KEY;

const LiveQuote = () => {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('loading'); // loading | ready | failed
  const busy = useRef(false);
  const mounted = useRef(false);
  const rootRef = useRef(null);

  const loadQuote = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus('loading');
    const [quote] = await Promise.all([
      fetchOneApiQuote({ key: apiKey }),
      new Promise((resolve) => setTimeout(resolve, 200)),
    ]);
    busy.current = false;
    if (!mounted.current) return;
    if (quote) setText(quote);
    setStatus(quote ? 'ready' : 'failed');
  }, []);

  useEffect(() => {
    mounted.current = true;
    let observer;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          loadQuote();
        },
        { rootMargin: '300px' },
      );
      observer.observe(rootRef.current);
    } else {
      loadQuote();
    }
    return () => {
      mounted.current = false;
      observer?.disconnect();
    };
  }, [loadQuote]);

  return (
    <figure className="footer-quote" ref={rootRef}>
      <div aria-live="polite">
        {status === 'failed' ? (
          <p className="footer-quote__text">Couldn’t load a quote.</p>
        ) : (
          <blockquote className={`footer-quote__text ${status === 'ready' ? 'quote-in' : 'quote-out'}`}>
            {text && `“${text}”`}
          </blockquote>
        )}
      </div>
      <button type="button" className="footer-quote__button" onClick={loadQuote}>
        <Dices size={16} aria-hidden="true" />
        {status === 'failed' ? 'Try again' : 'Another quote'}
      </button>
    </figure>
  );
};

const HobbitQuoteGenerator = () => (apiKey ? <LiveQuote /> : null);

export default HobbitQuoteGenerator;
