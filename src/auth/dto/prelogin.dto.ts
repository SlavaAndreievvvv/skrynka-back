import { IsNormalizedEmail } from '../../common/validation/decorators.js';

export class PreloginDto {
  @IsNormalizedEmail()
  email: string;
}
