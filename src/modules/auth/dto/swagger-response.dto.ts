import { ApiProperty } from '@nestjs/swagger';
import { AuthResponseDto, LoginResponseDto } from './auth-response.dto';

/**
 * Swagger response models for Auth endpoints
 */
export class RegisterSuccessResponseDto {
  @ApiProperty({ type: AuthResponseDto })
  data: AuthResponseDto;

  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'User registered successfully' })
  message: string;
}

export class LoginSuccessResponseDto {
  @ApiProperty({ type: LoginResponseDto })
  data: LoginResponseDto;

  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Login successful' })
  message: string;
}

export class ProfileSuccessResponseDto {
  @ApiProperty({ type: AuthResponseDto })
  data: AuthResponseDto;

  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'User profile retrieved successfully' })
  message: string;
}
