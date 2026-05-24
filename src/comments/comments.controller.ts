import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CommentsService } from './comments.service';
import { MentionsService } from '../mentions/mentions.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';
import { Comment } from '../entities/comment.entity';

@ApiTags('comments')
@ApiBearerAuth('access-token')
@Controller()
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly mentionsService: MentionsService,
  ) {}

  @Post('tickets/:ticketId/comments')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create a comment on a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiBody({ type: CreateCommentDto })
  @ApiResponse({ status: 200, description: 'Comment created', type: Comment })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(
    @Param('ticketId') ticketId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.create(ticketId, dto, user.id);
  }

  @Get('tickets/:ticketId/comments')
  @ApiOperation({ summary: 'List all comments for a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Array of comments',
    type: [Comment],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findByTicket(@Param('ticketId') ticketId: string) {
    return this.commentsService.findByTicket(ticketId);
  }

  @Patch('tickets/:ticketId/comments/:commentId')
  @ApiOperation({ summary: 'Update a comment' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiParam({ name: 'commentId', description: 'Comment UUID', format: 'uuid' })
  @ApiBody({ type: UpdateCommentDto })
  @ApiResponse({ status: 200, description: 'Comment updated', type: Comment })
  @ApiNotFoundResponse({ description: 'Comment not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  update(
    @Param('ticketId') _ticketId: string,
    @Param('commentId') commentId: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.update(commentId, dto, user.id);
  }

  @Delete('tickets/:ticketId/comments/:commentId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete a comment' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiParam({ name: 'commentId', description: 'Comment UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Comment deleted' })
  @ApiNotFoundResponse({ description: 'Comment not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  remove(
    @Param('ticketId') _ticketId: string,
    @Param('commentId') commentId: string,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.remove(commentId, user.id);
  }
}
