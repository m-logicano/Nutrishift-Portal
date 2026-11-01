# API Contract: Geo-Info Endpoint (`/api/geo-info`)

## Endpoint Specification
- **Path**: `/api/geo-info`
- **Method**: `GET`
- **Access**: Public / Authenticated Staff
- **Runtime**: Next.js App Router (Node.js runtime for `geoip-lite`)

---

## Request
### Headers
- `x-forwarded-for` (Client IP chain from reverse proxy/CDN)
- `x-real-ip` (Client IP)
- `cf-ipcountry` (Cloudflare Country Code header)
- `accept-language` (Language negotiation header)

### Query Parameters
- `region` (optional string): Region hint (e.g. `eg`, `sa`, `ae`) for dev fallback.

---

## Response
### Status Codes
- `200 OK`: Successful lookup or safe fallback.

### JSON Response Schema
```typescript
export interface GeoInfoResponse {
  ip: string;
  country: string;       // ISO 2-letter uppercase country code (e.g. 'EG', 'SA')
  city: string;          // City name if available (e.g. 'Cairo')
  region: string;        // Region / State code if available
  dialCode: string;      // Phone dial code (e.g. '20', '966')
  isDevFallback: boolean;// True if client IP was private/localhost
  devFallbackLabel?: string;
}
```

### Example Response (Localhost / Egypt Fallback)
```json
{
  "ip": "127.0.0.1",
  "country": "EG",
  "city": "Cairo",
  "region": "C",
  "dialCode": "20",
  "isDevFallback": true,
  "devFallbackLabel": "Egypt (Localhost Fallback)"
}
```
