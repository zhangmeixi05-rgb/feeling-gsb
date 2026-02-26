Page({
  data: {
    activeTab: 'received', // 'received' 或 'sent'
    receivedRequests: [],
    sentRequests: [],
    userInfo: null,
    isLoading: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo }, () => {
        this.loadRequestHistory();
      });
    }
  },

  onShow() {
    if (this.data.userInfo) {
      this.loadRequestHistory();
    }
  },

  onPullDownRefresh() {
    this.loadRequestHistory().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 切换标签
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
  },

  // 加载申请历史
  loadRequestHistory() {
    const userId = this.data.userInfo._id;
    if (!userId) return Promise.resolve();

    this.setData({ isLoading: true });

    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'friend-request-history',
        data: { userId },
        success: res => {
          if (res.result && res.result.success) {
            this.setData({
              receivedRequests: res.result.data.received,
              sentRequests: res.result.data.sent,
              isLoading: false
            });
            resolve();
          } else {
            wx.showToast({ title: '加载失败', icon: 'none' });
            this.setData({ isLoading: false });
            reject();
          }
        },
        fail: err => {
          console.error('获取历史记录失败', err);
          wx.showToast({ title: '网络异常', icon: 'none' });
          this.setData({ isLoading: false });
          reject(err);
        }
      });
    });
  },

  // 修改拒绝的申请（重新同意）- 只在历史记录页面有此功能
  modifyRejectedRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName, reason } = request;
    const self = this.data.userInfo;

    wx.showModal({
      title: '修改申请状态',
      content: '确定要同意该好友申请吗？',
      success: (res) => {
        if (res.confirm) {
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
              if (res.result && res.result.success) {
                wx.showToast({ title: '添加成功', icon: 'success' });

                // 发送申请理由到聊天页面作为验证消息
                if (reason) {
                  this.sendVerifyMessage(requesterId, reason);
                }

                // 刷新列表
                this.loadRequestHistory();

                // 刷新好友页面
                const pages = getCurrentPages();
                const mySettingPage = pages.find(p => p.route === 'pages/my_setting/index');
                if (mySettingPage) {
                  mySettingPage.loadFriendsFromCloud();
                  mySettingPage.loadFriendRequests();
                }
              } else {
                wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
              }
            },
            fail: err => {
              console.error('修改申请状态失败', err);
              wx.showToast({ title: '网络异常', icon: 'none' });
            }
          });
        }
      }
    });
  },

  // 重新申请（针对被拒绝的申请）
  reapplyFriend(e) {
    const request = e.currentTarget.dataset.request;
    const { friendId, targetNickName } = request;
    const self = this.data.userInfo;

    wx.showModal({
      title: '重新申请好友',
      content: '请输入申请理由',
      editable: true,
      success: (res) => {
        if (res.confirm && res.content.trim() !== '') {
          wx.cloud.callFunction({
            name: 'add-friend',
            data: {
              userId: self._id,
              friendId: friendId,
              reason: res.content.trim(),
              nickName: self.nickName,
              avatarUrl: self.avatarUrl
            },
            success: res => {
              if (res.result && res.result.success) {
                wx.showToast({ title: '申请已发送', icon: 'success' });
                // 刷新列表
                this.loadRequestHistory();
              } else {
                wx.showToast({ title: res.result.message || '申请失败', icon: 'none' });
              }
            },
            fail: err => {
              console.error('重新申请失败', err);
              wx.showToast({ title: '请求失败', icon: 'none' });
            }
          });
        }
      }
    });
  },

  // 发送验证消息到聊天
  sendVerifyMessage(friendId, reason) {
    const self = this.data.userInfo;
    const chat_id = this.generateChatId(self._id, friendId);

    const verifyMessage = {
      from: '系统',
      content: reason,
      type: 'system',
      time: new Date().toLocaleTimeString(),
      avatar: '/img/xtxx.jpg'
    };

    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: verifyMessage },
      success: res => {
        console.log('验证消息发送成功', res);
      },
      fail: err => {
        console.error('验证消息发送失败', err);
      }
    });
  },

  // 生成唯一 chat_id
  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
});
