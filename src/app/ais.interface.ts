export interface AisData {
  Message: Message;
  MessageType: string;
  MetaData: MetaData;
}

export interface Message {
  PositionReport: PositionReport;
}

export interface PositionReport {
  Cog: number;
  CommunicationState: number;
  Latitude: number;
  Longitude: number;
  MessageID: number;
  NavigationalStatus: number;
  PositionAccuracy: boolean;
  Raim: boolean;
  RateOfTurn: number;
  RepeatIndicator: number;
  Sog: number;
  Spare: number;
  SpecialManoeuvreIndicator: number;
  Timestamp: number;
  TrueHeading: number;
  UserID: number;
  Valid: boolean;
}

export interface MetaData {
  MMSI: number;
  MMSI_String: number;
  ShipName: string;
  latitude: number;
  longitude: number;
  time_utc: string;
  trueHeading: number;
  sog: number;
}
