import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DependenciesService } from './dependencies.service';
import { AddDependencyDto } from './dto/add-dependency.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';
import { TicketDependency } from '../entities/ticket-dependency.entity';

@ApiTags('dependencies')
@ApiBearerAuth('access-token')
@Controller('tickets/:ticketId/dependencies')
export class DependenciesController {
  constructor(private readonly dependenciesService: DependenciesService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Add a blocking dependency to a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiBody({ type: AddDependencyDto })
  @ApiResponse({
    status: 200,
    description: 'Dependency added',
    type: TicketDependency,
  })
  @ApiResponse({
    status: 400,
    description: 'Validation error or circular dependency',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  addDependency(
    @Param('ticketId') ticketId: string,
    @Body() dto: AddDependencyDto,
    @CurrentUser() user: User,
  ) {
    return this.dependenciesService.addDependency(ticketId, dto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all dependencies for a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Array of ticket dependencies',
    type: [TicketDependency],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDependencies(@Param('ticketId') ticketId: string) {
    return this.dependenciesService.getDependencies(ticketId);
  }

  @Delete(':blockerId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove a blocking dependency from a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiParam({
    name: 'blockerId',
    description: 'Blocker ticket UUID',
    format: 'uuid',
  })
  @ApiResponse({ status: 200, description: 'Dependency removed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  removeDependency(
    @Param('ticketId') ticketId: string,
    @Param('blockerId') blockerId: string,
    @CurrentUser() user: User,
  ) {
    return this.dependenciesService.removeDependency(
      ticketId,
      blockerId,
      user.id,
    );
  }
}
