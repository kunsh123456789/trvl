import { file } from "./platform";
import type { MapMemento } from "./types";

const stop = (id: string, title: string, story: string, date: string, place: string, country: string, countryName: string, lat: number, lng: number, picture = id): MapMemento => ({
  id: `demo-${id}`, title, story, date, place, country, countryName, lat, lng, hasPhoto: true,
  thumb: file(`demo/${picture}-thumb.jpg`), photo: file(`demo/${picture}.jpg`), demo: true,
});

/** The demo trip. The pictures are drawings, and it is always labeled as a demo. */
export const DEMO_TRIP: MapMemento[] = [
  stop("lisbon", "Tram 28, standing room only", "We hung on to the straps all the way up to Graça, then walked back down for custard tarts.", "2016-05-14", "Lisbon", "PT", "Portugal", 38.7142, -9.1307),
  stop("zermatt", "The lake below the Matterhorn", "Up before sunrise. The water was so still that the mountain showed up twice.", "2016-05-21", "Zermatt", "CH", "Switzerland", 46.0118, 7.8003, "zermatt-now"),
  stop("venice", "Lost on purpose", "We put the map away and followed the canals until dinner.", "2016-05-26", "Venice", "IT", "Italy", 45.4343, 12.3388),
  stop("santorini", "Too many steps, worth it", "Everyone comes for the sunset. The quiet hour after it was better.", "2016-06-02", "Oia", "GR", "Greece", 36.4618, 25.3753),
  stop("giza", "Camels at sundown", "The last stop. Sand in everything, and nobody minded.", "2016-06-09", "Giza", "EG", "Egypt", 29.9765, 31.1285),
];
