import { describe, expect, it } from "vitest";
import { describePosition, directionsUrl, distanceMetres, formatAccuracy, formatCoordinates, formatDistance, positionSchema } from "./position";

describe("positions", () => {
  it("rounds coordinates to 6 places and accuracy to whole metres", () => {
    expect(positionSchema.parse({ lat: -1.29853012, lng: 36.81491199, accuracyM: 12.6, source: "device" })).toEqual({
      lat: -1.29853,
      lng: 36.814912,
      accuracyM: 13,
      source: "device",
    });
  });

  it("formats coordinates, accuracy and distance for people", () => {
    expect(formatCoordinates({ lat: -1.2985, lng: 36.8149 })).toBe("-1.298500, 36.814900");
    expect(formatAccuracy(8.2)).toBe("±8 m");
    expect(formatAccuracy(1500)).toBe("±1.5 km");
    expect(formatDistance(350.4)).toBe("350 m");
    expect(describePosition({ source: "device", accuracyM: 8 })).toBe("Device GPS, ±8 m");
    expect(describePosition({ source: "map" })).toBe("Placed on the map");
  });

  it("builds a directions link to the point and nothing else", () => {
    expect(directionsUrl({ lat: -4.0435, lng: 39.6682 })).toBe("https://www.google.com/maps/dir/?api=1&destination=-4.0435,39.6682");
  });

  it("measures Nairobi to Mombasa at about 440 km", () => {
    const km = distanceMetres({ lat: -1.2864, lng: 36.8172 }, { lat: -4.0435, lng: 39.6682 }) / 1000;
    expect(km).toBeGreaterThan(430);
    expect(km).toBeLessThan(450);
  });
});
