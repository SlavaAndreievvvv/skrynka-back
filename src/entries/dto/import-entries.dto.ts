import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { EntryPayloadDto } from '../../common/dto/entry-payload.dto.js';
import { MAX_IMPORT_BATCH } from '../entries.constants.js';

/** Entries re-encrypted in the browser with the current key; stored all or none. */
export class ImportEntriesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_IMPORT_BATCH)
  @ValidateNested({ each: true })
  @Type(() => EntryPayloadDto)
  entries: EntryPayloadDto[];
}
