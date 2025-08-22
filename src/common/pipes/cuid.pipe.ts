import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { isCuid } from 'cuid';

@Injectable()
export class ParseCUIDPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isCuid(value)) {
      // Use a CUID validation function
      throw new BadRequestException('Invalid CUID');
    }
    return value;
  }
}
