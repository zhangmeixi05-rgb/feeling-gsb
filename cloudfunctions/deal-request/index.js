const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

// 生成唯一 chat_id
function generateChatId(userId1, userId2) {
  return [userId1, userId2].sort().join('_');
}

exports.main = async (event, context) => {
  const { requestId, agree, userId, friendId, userInfo, friendInfo, reason } = event;

  console.log('⚙️ 接收到参数：', { requestId, agree, userId, friendId });

  if (!requestId || typeof agree === 'undefined') {
    return { success: false, message: '参数缺失' };
  }

  try {
    // 确定状态
    const status = agree ? 'accepted' : 'rejected';

    console.log('🔄 正在更新 fellow 表');
    await db.collection('fellow').doc(requestId).update({
      data: {
        status: status,
        isAgree: agree, // 保留旧字段兼容性
        updatedAt: db.serverDate()
      }
    });

    if (agree) {
      const friendCol = db.collection('friend');

      console.log('📦 检查是否已存在好友记录');
      const exist1 = await friendCol.where({ userId, friendId }).count();
      if (exist1.total === 0) {
        console.log('🟢 添加 user -> friend');
        await friendCol.add({
          data: {
            userId,
            friendId,
            nickName: friendInfo?.nickName || '',
            avatarUrl: friendInfo?.avatarUrl || '',
            createdAt: db.serverDate()
          }
        });
      }

      const exist2 = await friendCol.where({ userId: friendId, friendId: userId }).count();
      if (exist2.total === 0) {
        console.log('🟢 添加 friend -> user');
        await friendCol.add({
          data: {
            userId: friendId,
            friendId: userId,
            nickName: userInfo?.nickName || '',
            avatarUrl: userInfo?.avatarUrl || '',
            createdAt: db.serverDate()
          }
        });
      }

      // 自动发送申请理由到聊天页面
      console.log('💬 发送申请理由到聊天');
      const chatId = generateChatId(userId, friendId);
      const systemMessage = {
        from: '系统',
        content: `你已添加了${friendInfo?.nickName || '对方'}，现在可以开始聊天了。\n申请理由：${reason || '请求添加为好友'}`,
        type: 'text',
        time: new Date().toLocaleString(),
        avatar: '/img/xtxx.jpg',
        isSystem: true
      };

      const chatCol = db.collection('chat');
      const chatRes = await chatCol.where({ chat_id: chatId }).get();

      if (chatRes.data.length > 0) {
        // 更新现有聊天记录
        await chatCol.doc(chatRes.data[0]._id).update({
          data: {
            list: _.push([systemMessage]),
            updatedAt: db.serverDate()
          }
        });
      } else {
        // 创建新的聊天记录
        await chatCol.add({
          data: {
            chat_id: chatId,
            user1: userId,
            user2: friendId,
            list: [systemMessage],
            createdAt: db.serverDate(),
            updatedAt: db.serverDate()
          }
        });
      }
      console.log('✅ 申请理由已发送到聊天');
    }

    console.log('✅ 操作成功');
    return { success: true, status: status };
  } catch (err) {
    console.error('❌ deal-request 出错', err);
    return {
      success: false,
      message: '处理失败',
      error: {
        message: err.message || '',
        stack: err.stack || '',
        name: err.name || ''
      }
    };
  }
};
