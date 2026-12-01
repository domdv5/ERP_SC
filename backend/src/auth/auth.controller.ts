import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  ParseUUIDPipe,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AnyLoggedInUser } from '@/common/decorators/route-access.decorator';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  CreateAuthDto,
  UpdateAuthDto,
  LoginAuthDto,
  FindAllUsersDto,
} from './dto/index';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { Public } from '@/common/decorators/public.decorator';
import type { RequestWithUser } from '@/common/types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get()
  @Permissions('user.manage')
  findAll(@Query() findAllUsersDto: FindAllUsersDto) {
    return this.authService.findAll(findAllUsersDto);
  }

  // Debe declararse antes de cualquier futuro `GET :id` — Nest resolvería
  // "roles" como el parámetro `id` si esa ruta se registrara primero.
  @Get('roles')
  @Permissions('user.manage')
  findAllRoles() {
    return this.authService.findAllRoles();
  }

  @Post()
  @Permissions('user.manage')
  create(@Body() createAuthDto: CreateAuthDto, @Req() req: RequestWithUser) {
    return this.authService.create(createAuthDto, req.user);
  }

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(@Body() loginAuthDto: LoginAuthDto) {
    return this.authService.login(loginAuthDto);
  }

  // Cada usuario cambia solo la suya; va antes de `PATCH :id`
  @Patch('me/password')
  @AnyLoggedInUser()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  changePassword(
    @Req() req: RequestWithUser,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(req.user.sub, changePasswordDto);
  }

  @Patch(':id')
  @Permissions('user.manage')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAuthDto: UpdateAuthDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.update(id, updateAuthDto, req.user);
  }
}
