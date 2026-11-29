import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class CreatePlayerBody {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 20)
  name!: string;
}
