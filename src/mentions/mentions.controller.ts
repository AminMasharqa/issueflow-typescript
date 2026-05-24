import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { MentionsService } from './mentions.service';

@ApiTags('mentions')
@ApiBearerAuth('access-token')
@Controller()
export class MentionsController {
  constructor(private readonly mentionsService: MentionsService) {}

  @Get('users/:userId/mentions')
  @ApiOperation({ summary: 'Get paginated mentions for a user' })
  @ApiParam({ name: 'userId', description: 'User UUID', format: 'uuid' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    description: 'Items per page (default: 20)',
    example: 20,
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of comments in which the user was mentioned',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              ticketId: { type: 'string', format: 'uuid' },
              authorId: { type: 'string', format: 'uuid' },
              content: { type: 'string' },
              createdAt: { type: 'string', format: 'date-time' },
              updatedAt: { type: 'string', format: 'date-time' },
              mentionedUsers: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    username: { type: 'string' },
                    fullName: { type: 'string' },
                  },
                },
              },
            },
          },
        },
        total: { type: 'number', example: 42 },
        page: { type: 'number', example: 1 },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getMentions(
    @Param('userId') userId: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    return this.mentionsService.getMentionsForUser(
      userId,
      parseInt(page, 10),
      parseInt(pageSize, 10),
    );
  }
}
