import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateAuthDto } from './create-auth.dto';

// Sin el `active = true` de CreateAuthDto: si no viene, no se toca (antes reactivaba usuarios)
export class UpdateAuthDto extends PartialType(
  OmitType(CreateAuthDto, ['active'] as const),
) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
