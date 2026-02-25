Page({
  data: {
    newFriendRequests: [],
    userInfo: null,
    loadDone: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo }, () => {
        this.loadFriendRequests();
      });
    }
  },

  navigateToHistory() {
    wx.navigateTo({
      url: '/pages/friend_history/index'
    });
  },

  // 调用 friend-request 云函数获取待同意的请求
  loadFriendRequests() {
    const userId = this.data.userInfo._id;
    wx.cloud.callFunction({
      name: 'friend-request',
      data: { userId },
      success: res => {
        if (res.result && res.result.success) {
          this.setData({ 
            newFriendRequests: res.result.data,
            loadDone: true
          });
        } else {
          this.setData({ loadDone: true });
          wx.showToast({ title: '加载请求失败', icon: 'none' });
        }
      },
      fail: err => {
        this.setData({ loadDone: true });
        console.error('获取请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  sendFirstMessage(friendId, friendNickName, friendAvatar, reason) {
    const self = this.data.userInfo;
    const chat_id = this.generateChatId(self._id, friendId);

    const newMessage = {
      from: self.nickName,
      content: '我通过了你的好友申请，' + (reason ? '验证消息: ' + reason : '我们开始聊天吧~'),
      type: 'system',
      time: new Date().toLocaleTimeString(),
      avatar: self.avatarUrl
    };

    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: newMessage },
      success: res => {
        console.log('系统消息发送成功', res);
      },
      fail: err => {
        console.error('系统消息发送失败', err);
      }
    });
  },

  // 接受好友请求
  acceptRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName, reason } = request;
    const self = this.data.userInfo;

    wx.showLoading({ title: '处理中...' });

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: true,
        userId: self._id,
        friendId: requesterId,
        userInfo: {
          nickName: self.nickName,
          avatarUrl: self.avatarUrl
        },
        friendInfo: {
          nickName,
          avatarUrl
        }
      },
      success: res => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.sendFirstMessage(requesterId, nickName, avatarUrl, reason);

          wx.showToast({ 
            title: '添加成功', 
            icon: 'success',
            duration: 1500
          });

          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        } else {
          wx.showToast({ title: res.result.message || '添加失败', icon: 'none' });
        }
      },
      fail: err => {
        wx.hideLoading();
        console.error('接受请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  // 拒绝好友请求
  rejectRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId } = request;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: false
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadFriendRequests();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('拒绝请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  }
});
