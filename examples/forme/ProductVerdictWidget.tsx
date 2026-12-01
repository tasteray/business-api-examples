import { useEffect } from 'react';

export interface ProductVerdictWidgetProps {
  title: string;
  /** Required non-empty medium label ("product", "book", "movie", "tv-series", "computer-game", "board-game", etc.). */
  medium?: string;
  description?: string;
  lang?: 'en' | 'pl';
  url?: string;
}

const SCRIPT_SRC = 'https://forme.tasteray.com/widget.js';

export function ProductVerdictWidget({
  title,
  medium = 'product',
  description,
  lang = 'en',
  url,
}: ProductVerdictWidgetProps) {
  useEffect(() => {
    if (document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      return;
    }
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.defer = true;
    document.head.appendChild(script);
  }, []);

  return (
    <div
      data-tasteray-feature="for-me"
      data-tasteray-title={title}
      data-tasteray-medium={medium}
      data-tasteray-description={description}
      data-tasteray-lang={lang}
      data-tasteray-url={url}
    />
  );
}
