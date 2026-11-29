import { IsInt, IsString } from 'class-validator';

export class GameEventBody {
  @IsString()
  gameId!: string;
}

export class MoveEventBody extends GameEventBody {
  @IsInt()
  cell!: number;
}
