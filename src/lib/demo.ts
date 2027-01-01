import { file } from "./platform";
import type { MapMemento, ShownPhoto } from "./types";

const shot = (picture: string, date: string): ShownPhoto => ({ key: picture, date, thumb: file(`demo/${picture}-thumb.jpg`), url: file(`demo/${picture}.jpg`) });
const stop = (id: string, title: string, story: string, date: string, place: string, country: string, countryName: string, lat: number, lng: number, tags: string[], photos = [shot(id, date)]): MapMemento => ({
  id: `demo-${id}`, title, story, date, place, country, countryName, lat, lng, tags, photos, thumb: photos[photos.length - 1].thumb, createdAt: 0, demo: true,
});

/** The demo trip. The pictures are drawings, and it is always labeled as a demo. */
export const DEMO_TRIP: MapMemento[] = [
  stop("lisbon", "Tram 28, standing room only", "We hung on to the straps all the way up to Graça, then walked back down for custard tarts.", "2016-05-14", "Lisbon", "PT", "Portugal", 38.7142, -9.1307, ["city", "food"]),
  stop("zermatt", "The lake below the Matterhorn", "Up before sunrise. The water was so still that the mountain showed up twice.", "2016-05-21", "Zermatt", "CH", "Switzerland", 46.0118, 7.8003, ["mountains"], [shot("zermatt-then", "1998-07-12"), shot("zermatt-now", "2016-05-21")]),
  stop("venice", "Lost on purpose", "We put the map away and followed the canals until dinner.", "2016-05-26", "Venice", "IT", "Italy", 45.4343, 12.3388, ["city"]),
  stop("santorini", "Too many steps, worth it", "Everyone comes for the sunset. The quiet hour after it was better.", "2016-06-02", "Oia", "GR", "Greece", 36.4618, 25.3753, ["sunset"]),
  stop("giza", "Camels at sundown", "The last stop. Sand in everything, and nobody minded.", "2016-06-09", "Giza", "EG", "Egypt", 29.9765, 31.1285, ["sunset", "desert"]),
];
