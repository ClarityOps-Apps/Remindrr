import { URL } from 'url';

export interface URLValidationResult {
  isValid: boolean;
  sanitizedUrl?: string;
  error?: string;
}

const SUSPICIOUS_PROTOCOLS = ['javascript:', 'data:', 'file:', 'vbscript:'];
const ALLOWED_PROTOCOLS = ['http:', 'https:'];

export async function validateAndSanitizeUrl(urlString: string): Promise<URLValidationResult> {
  if (!urlString || typeof urlString !== 'string') {
    return {
      isValid: false,
      error: 'URL is required and must be a string'
    };
  }

  const trimmedUrl = urlString.trim();
  
  if (trimmedUrl.length === 0) {
    return {
      isValid: false,
      error: 'URL cannot be empty'
    };
  }

  if (trimmedUrl.length > 2048) {
    return {
      isValid: false,
      error: 'URL is too long (max 2048 characters)'
    };
  }

  try {
    const parsedUrl = new URL(trimmedUrl);

    if (SUSPICIOUS_PROTOCOLS.includes(parsedUrl.protocol.toLowerCase())) {
      return {
        isValid: false,
        error: `Suspicious protocol detected: ${parsedUrl.protocol}`
      };
    }

    if (!ALLOWED_PROTOCOLS.includes(parsedUrl.protocol.toLowerCase())) {
      return {
        isValid: false,
        error: `Protocol not allowed: ${parsedUrl.protocol}`
      };
    }

    if (!parsedUrl.hostname || parsedUrl.hostname.length === 0) {
      return {
        isValid: false,
        error: 'URL must have a valid hostname'
      };
    }

    if (parsedUrl.hostname === 'localhost' || 
        parsedUrl.hostname.startsWith('127.') ||
        parsedUrl.hostname.startsWith('192.168.') ||
        parsedUrl.hostname.startsWith('10.') ||
        parsedUrl.hostname.startsWith('172.')) {
      return {
        isValid: false,
        error: 'Private/local IP addresses are not allowed'
      };
    }

    const sanitizedUrl = parsedUrl.toString();

    return {
      isValid: true,
      sanitizedUrl
    };
  } catch (error) {
    return {
      isValid: false,
      error: `Invalid URL format: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

export async function validateUrlBatch(urls: string[]): Promise<Map<string, URLValidationResult>> {
  const results = new Map<string, URLValidationResult>();
  
  for (const url of urls) {
    const result = await validateAndSanitizeUrl(url);
    results.set(url, result);
  }
  
  return results;
}

export function filterValidUrls(urls: string[], validationResults: Map<string, URLValidationResult>): string[] {
  return urls.filter(url => {
    const result = validationResults.get(url);
    return result?.isValid === true;
  });
}
