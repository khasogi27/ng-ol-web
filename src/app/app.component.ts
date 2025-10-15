import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AngularOpenlayersModule, MapComponent, ViewComponent } from 'ng-openlayers';
import { Coordinate } from 'ol/coordinate';
import { boundingExtent } from 'ol/extent';
import { fromLonLat, transform } from 'ol/proj';
import { FormsModule } from '@angular/forms';
import JSZip from 'jszip';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import { KML } from 'ol/format';
import { Stroke, Style } from 'ol/style';
import { Subscription } from 'rxjs';
import { AisService } from './ais.service';
import { AisData, MetaData } from './ais.interface';
import { ObjectEvent } from 'ol/Object';
import { Feature, MapBrowserEvent } from 'ol';


interface BaseResponse<T> {
  code: 0 | 1,
  data: T
}

interface Position {
  lat: number;
  lng: number;
}

interface GeoJson {
  lines: Position[][],
  zone1: Position[][],
  zone2: Position[][],
  zone3: Position[][]
}

interface Zone {
  id: number,
  width: number,
  strokeColor: string,
  fillColor: string,
  data: Coordinate[][]
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    AngularOpenlayersModule,
    FormsModule,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  providers: [AisService]
})
export class AppComponent implements OnInit, OnDestroy {

  @ViewChild(MapComponent) mapComp!: MapComponent;
  @ViewChild(ViewComponent) viewComp!: ViewComponent;

  url: string = 'https://cartodb-basemaps-a.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png';

  coordinate: number[] = [118, -2.5]; // [104.1584208, 1.1674374];

  kmzLayer!: VectorLayer<VectorSource>;

  arrLine: Coordinate[][] = [];
  arrZone: Zone[] = [];

  aisMessages: AisData[] = [];
  zoomInit: number = 5;
  zoomLevel: number = 5;
  selectShips: MetaData | undefined = undefined;

  ships: MetaData[] = [];
  isConnected = false;
  private subscription: Subscription | undefined;

  private http = inject(HttpClient);
  private aisService = inject(AisService);

  constructor() {}

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.aisService.disconnect();
  }

  ngOnInit(): void {
    this._loadDataFromAssets();
    // this._loadKmzFile();
    this.startConnection();
  }

  onClickMap(event: MapBrowserEvent<MouseEvent>) {
    let selected = false;
    this.mapComp.instance.forEachFeatureAtPixel(event.pixel, (f) => {
      if (f instanceof Feature) {
        const findMmsi = this.ships.find(shp => shp.MMSI == f.getId());
        this.selectShips = findMmsi;
        selected = true;
      }
    })
    if (!selected) this.selectShips = undefined;
  }

  onChangeResolution(event: ObjectEvent): void {
    this.zoomLevel = event.target.getZoom()
  }

  startConnection(): void {
    this.aisService.connect();
    this.subscription = this.aisService.getAisData()
      .subscribe((data: AisData) => {
        this._updateOrAddShip(
          data.MetaData,
          data.Message.PositionReport.TrueHeading,
          data.Message.PositionReport.Sog,
        );
      });
    this.isConnected = true;
  }

  handleCoord(ship: MetaData) {
    return ship.longitude.toFixed(7) + ', ' + ship.latitude.toFixed(7);
  }

  private _updateOrAddShip(newShipMetaData: MetaData, trueHeading: number, sog: number): void {
    const existingShipIndex = this.ships.findIndex(
      ship => ship.MMSI === newShipMetaData.MMSI
    );

    const shipWithMore: MetaData = {
      ...newShipMetaData,
      trueHeading: trueHeading,
      sog: sog,
    };

    if (existingShipIndex > -1) {
      this.ships[existingShipIndex] = shipWithMore;
    } else {
      this.ships.push(shipWithMore);
    }
  }

  getHandleRotate(ship: MetaData): number {
    return ship.trueHeading * Math.PI / 180;
  }

  private _loadKmzFile(): void {
    const arrUrl = ['assets/Batam Lines 10m.shp.kmz', 'assets/Batam Lines.shp.kmz'];
    for (let i = 0; i < arrUrl.length; i++) {
      this.http.get(arrUrl[i], { responseType: 'arraybuffer' })
        .subscribe({
          next: async (arrayBuffer) => {
            try {
              const zip = await JSZip.loadAsync(arrayBuffer);

              let kmlFile: JSZip.JSZipObject | null = null;
              zip.forEach((relativePath, file) => {
                if (relativePath.endsWith('.kml')) {
                  kmlFile = file;
                }
              });

              if (!kmlFile) {
                console.error('No KML found in KMZ');
                return;
              }

              const kmlText = await (kmlFile as JSZip.JSZipObject).async('string');

              const kmlFormat = new KML({ extractStyles: true });
              const features = kmlFormat.readFeatures(kmlText, {
                dataProjection: 'EPSG:4326',
                featureProjection: 'EPSG:3857'
              });

              const styleFunction = (feature: any) => {
                return new Style({
                  stroke: new Stroke({
                    color: 'grey',
                    width: 1
                  }),
                  // text: new Text({
                  //   text: feature.get('name') || 'Line',
                  //   font: '14px Calibri,sans-serif',
                  //   fill: new Fill({ color: '#000' }),
                  //   stroke: new Stroke({ color: '#fff', width: 3 }),
                  //   // placement: 'line',
                  //   overflow: true
                  // })
                });
              };

              features.forEach(f => f.setStyle(styleFunction(f)));

              const vectorSource = new VectorSource({ features });
              this.kmzLayer = new VectorLayer({
                source: vectorSource,
                style: styleFunction
              });

              // const finalFeatures: Feature[] = [];

              // const lineStyle = new Style({
              //   stroke: new Stroke({
              //     color: '#ff0000',
              //     width: 4
              //   })
              // });

              // const labelStyle = (text: string) =>
              //   new Style({
              //     text: new Text({
              //       text,
              //       font: '12px Calibri,sans-serif',
              //       fill: new Fill({ color: '#000' }),
              //       stroke: new Stroke({ color: '#fff', width: 3 }),
              //       offsetY: -10
              //     })
              // });

              // features.forEach((f) => {
              //   const geom = f.getGeometry();
              //   if (geom instanceof LineString) {
              //     f.setStyle(lineStyle);
              //     finalFeatures.push(f);

              //     const length = getLength(geom);

              //     const step = 50000;
              //     const count = Math.floor(length / step);

              //     for (let i = 1; i <= count; i++) {
              //       const fraction = (i * step) / length;
              //       const coord = geom.getCoordinateAt(fraction);

              //       const point = new Feature({
              //         geometry: new Point(coord)
              //       });
              //       point.setStyle(labelStyle(`${i * 50} km`));
              //       finalFeatures.push(point);
              //     }
              //   }
              // });

              // const vectorSource = new VectorSource({ features: finalFeatures });
              // this.kmzLayer = new VectorLayer({ source: vectorSource });

              this.mapComp.instance.addLayer(this.kmzLayer);

              const extent = vectorSource.getExtent();
              // this.mapComp.instance.getView().fit(extent, { duration: 1500, padding: [50, 50, 50, 50] });

            } catch (err) {
              console.error('Error parsing KMZ', err);
            }
          },
          error: (e) => {
            console.error('Error loading KMZ file:', e);
          }
        });
    }
  }

  private _loadDataFromAssets(): void {
    this.http.get<BaseResponse<GeoJson>>('assets/response.json')
      .subscribe({
        next: (resp) => {
          if (resp.code != 0 || !resp.data) {
            console.log('Data Null or Error Code received');
            return;
          }

          // this.arrLine = resp.data.lines.map(line => line.map(ln => [ln.lng, ln.lat] as Coordinate));

          const zone1 = resp.data.zone1.map(line => line.map(ln => [ln.lng, ln.lat] as Coordinate));
          const zone2 = resp.data.zone2.map(line => line.map(ln => [ln.lng, ln.lat] as Coordinate));
          const zone3 = resp.data.zone3.map(line => line.map(ln => [ln.lng, ln.lat] as Coordinate));
          const arrZone = [zone3, zone2, zone1];
          const strokeColors: string[] = ['', '', '#d63939'];
          const fillColors: string[] = ['rgba(47, 179, 68, 0.35)', 'rgba(245, 159, 0, 0.35)', 'rgba(214, 57, 57, 0.35)'];

          for (let i = 0; i < 3; i++) {
            // this.arrZone.push({ id: i +1, width: 0, strokeColor: strokeColors[i], fillColor: fillColors[i], data: arrZone[i] });
          }

          this._fitContent([...resp.data.lines, ...resp.data.zone1, ...resp.data.zone2, ...resp.data.zone3]);
        },
        error: (e) => {
          console.error('Error fetching data:', e);
        }
      });
  }

  private _fitContent(lines: Position[][]): void {
    const arrLine = lines.map(line => line.map(ln => fromLonLat([ln.lng, ln.lat])));
    const alllCoords: Coordinate[] = arrLine.flat();

    if (alllCoords.length > 0 && this.mapComp && this.mapComp.instance) {
      const extent = boundingExtent(alllCoords);
      this.mapComp.instance.getView().fit(extent, {
        duration: 1500, padding: [50, 50, 50, 50]
      });
    }
  }

}
