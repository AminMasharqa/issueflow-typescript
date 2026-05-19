import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { DependenciesService } from './dependencies.service';
import { AddDependencyDto } from './dto/add-dependency.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';

@Controller('tickets/:ticketId/dependencies')
export class DependenciesController {
  constructor(private readonly dependenciesService: DependenciesService) {}

  @Post()
  @HttpCode(200)
  addDependency(
    @Param('ticketId') ticketId: string,
    @Body() dto: AddDependencyDto,
    @CurrentUser() user: User,
  ) {
    return this.dependenciesService.addDependency(ticketId, dto, user.username);
  }

  @Get()
  getDependencies(@Param('ticketId') ticketId: string) {
    return this.dependenciesService.getDependencies(ticketId);
  }

  @Delete(':blockerId')
  @HttpCode(200)
  removeDependency(
    @Param('ticketId') ticketId: string,
    @Param('blockerId') blockerId: string,
    @CurrentUser() user: User,
  ) {
    return this.dependenciesService.removeDependency(
      ticketId,
      blockerId,
      user.username,
    );
  }
}
