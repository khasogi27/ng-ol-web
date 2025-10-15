import { Injectable } from '@angular/core';
import { Socket } from 'ngx-socket-io';
import { Observable } from 'rxjs';
import { AisData } from './ais.interface';

@Injectable({
  providedIn: 'root'
})
export class AisService {

  constructor(private socket: Socket) {}

  connect(): void {
    if (!this.socket.ioSocket.connected) {
      this.socket.connect();
    }
  }

  getAisData(): Observable<AisData> {
    return this.socket.fromEvent<AisData>('ais-data');
  }

  disconnect(): void {
    if (this.socket.ioSocket.connected) {
      this.socket.disconnect();
    }
  }
}
