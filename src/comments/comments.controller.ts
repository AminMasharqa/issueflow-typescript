import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CommentsService } from './comments.service';
import { MentionsService } from '../mentions/mentions.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';

@Controller()
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly mentionsService: MentionsService,
  ) {}

  @Post('tickets/:ticketId/comments')
  @HttpCode(200)
  create(
    @Param('ticketId') ticketId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.create(ticketId, dto, user.username);
  }

  @Get('tickets/:ticketId/comments')
  findByTicket(@Param('ticketId') ticketId: string) {
    return this.commentsService.findByTicket(ticketId);
  }

  @Patch('tickets/:ticketId/comments/:commentId')
  update(
    @Param('ticketId') _ticketId: string,
    @Param('commentId') commentId: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.update(commentId, dto, user.id, user.username);
  }

  @Delete('tickets/:ticketId/comments/:commentId')
  @HttpCode(200)
  remove(
    @Param('ticketId') _ticketId: string,
    @Param('commentId') commentId: string,
    @CurrentUser() user: User,
  ) {
    return this.commentsService.remove(commentId, user.username);
  }

  @Get('users/:userId/mentions')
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
